"""REST API Blueprint for AQUAVISION 3D."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

import pandas as pd
from flask import Blueprint, jsonify, request

from config import DISCLAIMER_TEXT, SAMPLE_CSV_PATH, SENSOR_OFFLINE_SECONDS, THRESHOLDS
from models.anomaly_detector import WaterAnomalyDetector
from services.database import DatabaseService
from services.sensor_simulator import SENSOR_BASELINES, SimulatedSensorStream
from simulation.network_simulator import EVENT_PROFILES, WaterNetworkSimulator

api_bp = Blueprint("api", __name__, url_prefix="/api")

# Shared service singletons (initialized by create_app)
network_sim = WaterNetworkSimulator()
detector = WaterAnomalyDetector()
db = DatabaseService()
sim_stream = SimulatedSensorStream()

# In-memory cache of latest reading & analysis per sensor/mp for fast dashboards
latest_readings: Dict[str, Dict[str, Any]] = {}
latest_analyses: Dict[str, Dict[str, Any]] = {}
last_seen_source: Dict[str, str] = {}
sensor_disconnected: Dict[str, bool] = {}


def seed_initial_readings() -> None:
    """Seed the database with recent sample readings if empty so dashboards work immediately."""
    existing = db.get_readings(limit=20)
    if existing:
        for r in existing:
            mp = r.get("mp_id")
            if mp:
                prev = latest_readings.get(mp)
                downstream = network_sim.get_downstream_summary(mp)
                analysis = detector.analyze_reading(r, prev, downstream)
                latest_readings[mp] = r
                latest_analyses[mp] = analysis
                last_seen_source[mp] = r.get("source", "simulated")
        return

    if SAMPLE_CSV_PATH.exists():
        df = pd.read_csv(SAMPLE_CSV_PATH)
        # Seed the last 18 readings per sensor for crisp historical charts
        tail_rows = (
            df.groupby("mp_id", sort=False)
            .tail(18)
            .sort_values(["timestamp", "mp_id"])
            .to_dict(orient="records")
        )
        for row in tail_rows:
            mp = row["mp_id"]
            reading = {
                "sensor_id": row["sensor_id"],
                "mp_id": mp,
                "node_id": row["node_id"],
                "ph": float(row["ph"]),
                "turbidity": float(row["turbidity"]),
                "tds": float(row["tds"]),
                "flow_rate": float(row["flow_rate"]),
                "timestamp": row["timestamp"],
                "source": "simulated",
            }
            db.save_reading(reading)
            prev = latest_readings.get(mp)
            downstream = network_sim.get_downstream_summary(mp)
            analysis = detector.analyze_reading(reading, prev, downstream)
            latest_readings[mp] = reading
            latest_analyses[mp] = analysis
            last_seen_source[mp] = "simulated"

            if analysis["status"] in ("warning", "critical"):
                db.save_alert(
                    {
                        "sensor_id": reading["sensor_id"],
                        "mp_id": mp,
                        "node_id": reading["node_id"],
                        "status": analysis["status"],
                        "severity": analysis["severity"],
                        "source": "simulated",
                        "message": analysis["explanation"],
                        "anomaly_score": analysis["anomaly_score"],
                        "created_at": reading["timestamp"],
                    }
                )


def _validate_reading_payload(data: Dict[str, Any]) -> tuple[Dict[str, Any] | None, str | None]:
    required = ["sensor_id", "mp_id", "ph", "turbidity", "tds", "flow_rate"]
    missing = [k for k in required if k not in data or data[k] is None or data[k] == ""]
    if missing:
        return None, f"Missing required fields: {', '.join(missing)}"

    mp_id = str(data["mp_id"]).strip().upper()
    node_id = network_sim.resolve_node_id(data.get("node_id") or mp_id)
    if not node_id:
        return None, f"Unknown monitoring point or node_id: {mp_id}"

    try:
        ph = float(data["ph"])
        turbidity = float(data["turbidity"])
        tds = float(data["tds"])
        flow_rate = float(data["flow_rate"])
    except (ValueError, TypeError):
        return None, "ph, turbidity, tds, and flow_rate must be numeric."

    if not (0.0 <= ph <= 14.0):
        return None, "pH must be between 0.0 and 14.0."
    if turbidity < 0.0 or turbidity > 1000.0:
        return None, "turbidity must be between 0 and 1000 NTU."
    if tds < 0.0 or tds > 10000.0:
        return None, "tds must be between 0 and 10000 ppm."
    if flow_rate < 0.0 or flow_rate > 2000.0:
        return None, "flow_rate must be between 0 and 2000 L/min."

    source = str(data.get("source", "hardware")).strip().lower()
    if source not in ("hardware", "simulated"):
        source = "hardware"

    ts = str(data.get("timestamp") or datetime.now(timezone.utc).isoformat())
    return (
        {
            "sensor_id": str(data["sensor_id"]).strip(),
            "mp_id": mp_id,
            "node_id": node_id,
            "ph": round(ph, 2),
            "turbidity": round(turbidity, 2),
            "tds": round(tds, 1),
            "flow_rate": round(flow_rate, 1),
            "timestamp": ts,
            "source": source,
        },
        None,
    )


def _ingest_reading(reading: Dict[str, Any]) -> Dict[str, Any]:
    mp = reading["mp_id"]
    prev = latest_readings.get(mp)
    db.save_reading(reading)
    downstream = network_sim.get_downstream_summary(mp)
    analysis = detector.analyze_reading(reading, prev, downstream)

    latest_readings[mp] = reading
    latest_analyses[mp] = analysis
    last_seen_source[mp] = reading.get("source", "simulated")
    sensor_disconnected[mp] = False

    if analysis["status"] in ("warning", "critical"):
        db.save_alert(
            {
                "sensor_id": reading["sensor_id"],
                "mp_id": mp,
                "node_id": reading["node_id"],
                "status": analysis["status"],
                "severity": analysis["severity"],
                "source": reading.get("source", "simulated"),
                "message": analysis["explanation"],
                "anomaly_score": analysis["anomaly_score"],
                "created_at": reading["timestamp"],
            }
        )
    return {"reading": reading, "analysis": analysis}


def _compute_sensor_status_list() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    result = []
    for base in SENSOR_BASELINES:
        mp = base["mp_id"]
        reading = latest_readings.get(mp)
        analysis = latest_analyses.get(mp)
        forced_offline = sensor_disconnected.get(mp, False)

        connection_status = "offline" if (forced_offline or not reading) else "online"
        age_seconds = None
        if reading and reading.get("timestamp"):
            try:
                ts_str = reading["timestamp"].replace("Z", "+00:00")
                dt = datetime.fromisoformat(ts_str)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                age_seconds = round((now - dt).total_seconds(), 1)
                # Keep simulated stream labeled clearly; only mark offline if user simulates disconnect or hardware is stale
                if reading.get("source") == "hardware" and age_seconds > SENSOR_OFFLINE_SECONDS:
                    connection_status = "offline"
            except Exception:
                pass

        result.append(
            {
                "sensor_id": base["sensor_id"],
                "mp_id": mp,
                "node_id": base["node_id"],
                "label": base["label"],
                "connection_status": connection_status,
                "water_status": analysis["status"] if analysis else "normal",
                "severity": analysis["severity"] if analysis else "Low",
                "source": last_seen_source.get(mp, "simulated"),
                "age_seconds": age_seconds,
                "last_reading": reading,
                "anomaly_score": analysis["anomaly_score"] if analysis else 0.0,
                "explanation": analysis["explanation"] if analysis else "",
            }
        )
    return result


@api_bp.route("/health", methods=["GET"])
def health():
    has_hardware = any(src == "hardware" for src in last_seen_source.values())
    return jsonify(
        {
            "status": "ok",
            "service": "AQUAVISION 3D API",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "storage": db.get_status(),
            "data_mode": "mixed_hardware_and_simulated" if has_hardware else "simulated_demo",
            "ai_model": detector.training_metrics,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/network", methods=["GET"])
def get_network():
    return jsonify(
        {
            "topology": network_sim.get_topology(),
            "event_profiles": network_sim.get_event_profiles(),
            "thresholds": THRESHOLDS,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/readings", methods=["POST"])
def receive_reading():
    """ESP32 / IoT ingestion endpoint accepting structured JSON sensor readings."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON body."}), 400

    reading, err = _validate_reading_payload(payload)
    if err:
        return jsonify({"error": err}), 400

    result = _ingest_reading(reading)
    return jsonify(
        {
            "status": "accepted",
            "storage_mode": db.mode,
            "reading": result["reading"],
            "analysis": result["analysis"],
            "disclaimer": DISCLAIMER_TEXT,
        }
    ), 201


@api_bp.route("/readings/latest", methods=["GET"])
def get_latest_readings():
    if not latest_readings:
        seed_initial_readings()
    sensors = _compute_sensor_status_list()
    has_hardware = any(s["source"] == "hardware" for s in sensors)
    counts = {"normal": 0, "warning": 0, "critical": 0, "offline": 0}
    for s in sensors:
        if s["connection_status"] == "offline":
            counts["offline"] += 1
        counts[s["water_status"]] = counts.get(s["water_status"], 0) + 1

    return jsonify(
        {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "data_mode": "mixed" if has_hardware else "simulated",
            "counts": counts,
            "sensors": sensors,
            "thresholds": THRESHOLDS,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/readings/history", methods=["GET"])
def get_readings_history():
    mp_id = request.args.get("mp_id")
    sensor_id = request.args.get("sensor_id")
    try:
        limit = max(10, min(int(request.args.get("limit", "120")), 500))
    except ValueError:
        limit = 120
    items = db.get_readings(mp_id=mp_id, sensor_id=sensor_id, limit=limit)
    return jsonify(
        {
            "count": len(items),
            "mp_id": mp_id,
            "sensor_id": sensor_id,
            "readings": items,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/sensors/status", methods=["GET"])
def get_sensors_status():
    sensors = _compute_sensor_status_list()
    return jsonify(
        {
            "count": len(sensors),
            "online": sum(1 for s in sensors if s["connection_status"] == "online"),
            "offline": sum(1 for s in sensors if s["connection_status"] == "offline"),
            "sensors": sensors,
        }
    )


@api_bp.route("/sensors/<mp_id>/toggle-connection", methods=["POST"])
def toggle_sensor_connection(mp_id: str):
    """Toggle simulated sensor disconnection for testing offline alerts."""
    mp = mp_id.upper()
    node_id = network_sim.resolve_node_id(mp)
    if not node_id:
        return jsonify({"error": f"Unknown monitoring point: {mp}"}), 404
    new_state = not sensor_disconnected.get(mp, False)
    sensor_disconnected[mp] = new_state
    if new_state:
        db.save_alert(
            {
                "sensor_id": network_sim.nodes[node_id].get("sensor_id", "UNKNOWN"),
                "mp_id": mp,
                "node_id": node_id,
                "status": "warning",
                "severity": "Moderate",
                "source": last_seen_source.get(mp, "simulated"),
                "message": f"Sensor disconnection notification: monitoring point {mp} stopped reporting.",
                "anomaly_score": 0,
            }
        )
    return jsonify({"mp_id": mp, "connection_status": "offline" if new_state else "online"})


@api_bp.route("/simulate/tick", methods=["POST"])
def simulate_sensor_tick():
    """Generate one clearly labeled batch of simulated demonstration readings."""
    batch = sim_stream.generate_batch()
    processed = []
    for reading in batch:
        if sensor_disconnected.get(reading["mp_id"], False):
            continue
        processed.append(_ingest_reading(reading))
    return jsonify(
        {
            "source": "simulated",
            "generated_count": len(processed),
            "active_injected_anomalies": sim_stream.injected_anomalies,
            "sensors": _compute_sensor_status_list(),
        }
    )


@api_bp.route("/simulate/inject-sensor-anomaly", methods=["POST"])
def inject_sensor_anomaly():
    """Inject or clear a simulated abnormal sensor signature for hackathon demos."""
    payload = request.get_json(silent=True) or {}
    mp_id = str(payload.get("mp_id", "MP-02")).upper()
    event_id = str(payload.get("event_id", "turbidity_spike"))
    clear = bool(payload.get("clear", False))

    if clear:
        sim_stream.clear_anomaly(payload.get("mp_id"))
        # Immediately generate a fresh normal batch so dashboard visibly recovers
        batch = sim_stream.generate_batch()
        for r in batch:
            if not sensor_disconnected.get(r["mp_id"], False):
                _ingest_reading(r)
        return jsonify({"status": "cleared", "sensors": _compute_sensor_status_list()})

    profile = EVENT_PROFILES.get(event_id, EVENT_PROFILES["turbidity_spike"])
    sim_stream.inject_anomaly(mp_id, profile["sample_deltas"])
    batch = sim_stream.generate_batch()
    target_result = None
    for r in batch:
        if not sensor_disconnected.get(r["mp_id"], False):
            res = _ingest_reading(r)
            if r["mp_id"] == mp_id:
                target_result = res
    return jsonify(
        {
            "status": "injected",
            "source": "simulated",
            "mp_id": mp_id,
            "event_id": event_id,
            "target_result": target_result,
            "sensors": _compute_sensor_status_list(),
        }
    )


@api_bp.route("/ai/model-info", methods=["GET"])
def get_model_info():
    return jsonify(
        {
            "metrics": detector.training_metrics,
            "feature_stats": detector.feature_stats,
            "thresholds": THRESHOLDS,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/ai/analyze", methods=["GET", "POST"])
def analyze_ai():
    """Analyze either a custom reading payload (POST) or all latest readings (GET)."""
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        reading, err = _validate_reading_payload(payload)
        if err:
            return jsonify({"error": err}), 400
        mp = reading["mp_id"]
        prev = latest_readings.get(mp)
        downstream = network_sim.get_downstream_summary(mp)
        analysis = detector.analyze_reading(reading, prev, downstream)
        return jsonify({"analysis": analysis, "disclaimer": DISCLAIMER_TEXT})

    if not latest_readings:
        seed_initial_readings()
    analyses = list(latest_analyses.values())
    analyses.sort(key=lambda a: (0 if a["status"] == "critical" else 1 if a["status"] == "warning" else 2, -a["anomaly_score"]))
    return jsonify(
        {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "model": detector.training_metrics,
            "analyses": analyses,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )


@api_bp.route("/ai/retrain", methods=["POST"])
def retrain_model():
    metrics = detector.train()
    # Re-score latest readings with updated model
    for mp, reading in list(latest_readings.items()):
        downstream = network_sim.get_downstream_summary(mp)
        latest_analyses[mp] = detector.analyze_reading(reading, None, downstream)
    return jsonify({"status": "retrained", "metrics": metrics})


@api_bp.route("/alerts", methods=["GET"])
def get_alerts():
    try:
        limit = max(5, min(int(request.args.get("limit", "40")), 200))
    except ValueError:
        limit = 40
    alerts = db.get_alerts(limit=limit)
    return jsonify({"count": len(alerts), "alerts": alerts})


@api_bp.route("/simulations", methods=["GET", "POST"])
def simulations():
    if request.method == "GET":
        sims = db.get_simulations(limit=30)
        return jsonify({"count": len(sims), "simulations": sims})

    payload = request.get_json(silent=True) or {}
    source_id = str(payload.get("source_mp_id") or payload.get("source_node_id") or "MP-02").strip()
    event_id = str(payload.get("event_id") or "turbidity_spike").strip()
    isolation_node_id = payload.get("isolation_node_id")
    if isolation_node_id == "" or isolation_node_id == "none":
        isolation_node_id = None
    try:
        speed = float(payload.get("speed_multiplier", 1.0))
    except (TypeError, ValueError):
        speed = 1.0

    try:
        result = network_sim.run_simulation(
            source_identifier=source_id,
            event_id=event_id,
            isolation_node_id=isolation_node_id,
            speed_multiplier=speed,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    # Save compact summary to persistence layer
    saved = db.save_simulation(
        {
            "source_node_id": result["baseline"]["source_node_id"],
            "source_node_name": result["baseline"]["source_node_name"],
            "event_id": event_id,
            "event_name": result["baseline"]["event_profile"]["name"],
            "isolation_node_id": isolation_node_id,
            "baseline_outlets_affected": len(result["baseline"]["summary"]["affected_outlets"]),
            "baseline_occupants": result["baseline"]["summary"]["estimated_occupants_exposed"],
            "comparison": result["comparison"],
            "is_hypothetical": True,
        }
    )
    result["id"] = saved["id"]
    result["saved_at"] = saved["created_at"]
    return jsonify(result), 201


@api_bp.route("/reports/summary", methods=["GET"])
def reports_summary():
    readings = db.get_readings(limit=400)
    alerts = db.get_alerts(limit=100)
    sims = db.get_simulations(limit=50)
    sensors = _compute_sensor_status_list()

    stats = {}
    if readings:
        df = pd.DataFrame(readings)
        for col in ("ph", "turbidity", "tds", "flow_rate"):
            if col in df.columns:
                vals = pd.to_numeric(df[col], errors="coerce").dropna()
                if not vals.empty:
                    stats[col] = {
                        "mean": round(float(vals.mean()), 2),
                        "min": round(float(vals.min()), 2),
                        "max": round(float(vals.max()), 2),
                        "std": round(float(vals.std()) if len(vals) > 1 else 0.0, 2),
                    }

    return jsonify(
        {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "storage": db.get_status(),
            "parameter_stats": stats,
            "total_readings_analyzed": len(readings),
            "total_alerts": len(alerts),
            "critical_alerts": sum(1 for a in alerts if a.get("status") == "critical"),
            "warning_alerts": sum(1 for a in alerts if a.get("status") == "warning"),
            "total_simulations": len(sims),
            "sensor_summary": sensors,
            "recent_alerts": alerts[:25],
            "recent_simulations": sims[:20],
            "ai_model": detector.training_metrics,
            "disclaimer": DISCLAIMER_TEXT,
        }
    )

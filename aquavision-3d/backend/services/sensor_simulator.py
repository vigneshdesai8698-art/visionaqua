"""Clearly labeled simulated ESP32 demonstration stream generator.

Used only when physical ESP32 hardware sensors are not connected. Every generated
reading is explicitly tagged with source="simulated".
"""
from __future__ import annotations

import math
import random
from datetime import datetime, timezone
from typing import Any, Dict, List

SENSOR_BASELINES: List[Dict[str, Any]] = [
    {"sensor_id": "SEN-01", "mp_id": "MP-01", "node_id": "NODE_CITY_MAIN", "label": "Municipal Supply Inlet", "ph": 7.22, "turbidity": 0.34, "tds": 236.0, "flow_rate": 94.0},
    {"sensor_id": "SEN-02", "mp_id": "MP-02", "node_id": "NODE_UG_TANK", "label": "Underground Tank UG-1", "ph": 7.19, "turbidity": 0.39, "tds": 241.0, "flow_rate": 91.5},
    {"sensor_id": "SEN-03", "mp_id": "MP-03", "node_id": "NODE_JCT_BASE", "label": "Basement Manifold", "ph": 7.18, "turbidity": 0.41, "tds": 244.0, "flow_rate": 90.0},
    {"sensor_id": "SEN-04", "mp_id": "MP-04", "node_id": "NODE_OH_TANK_W", "label": "Overhead Tank A (West)", "ph": 7.24, "turbidity": 0.43, "tds": 249.0, "flow_rate": 48.0},
    {"sensor_id": "SEN-05", "mp_id": "MP-05", "node_id": "NODE_OH_TANK_E", "label": "Overhead Tank B (East)", "ph": 7.23, "turbidity": 0.42, "tds": 246.0, "flow_rate": 30.0},
    {"sensor_id": "SEN-06", "mp_id": "MP-06", "node_id": "NODE_F3_HUB", "label": "Floor 3 Distribution Hub", "ph": 7.21, "turbidity": 0.45, "tds": 248.0, "flow_rate": 77.0},
    {"sensor_id": "SEN-07", "mp_id": "MP-07", "node_id": "NODE_F2_HUB", "label": "Floor 2 Distribution Hub", "ph": 7.20, "turbidity": 0.47, "tds": 251.0, "flow_rate": 52.0},
    {"sensor_id": "SEN-08", "mp_id": "MP-08", "node_id": "NODE_F1_HUB", "label": "Floor 1 Distribution Hub", "ph": 7.17, "turbidity": 0.48, "tds": 253.0, "flow_rate": 25.0},
]


class SimulatedSensorStream:
    def __init__(self) -> None:
        self._step = 0
        self._rng = random.Random(101)
        self.injected_anomalies: Dict[str, Dict[str, float]] = {}

    def inject_anomaly(self, mp_id: str, deltas: Dict[str, float]) -> None:
        self.injected_anomalies[mp_id] = dict(deltas)

    def clear_anomaly(self, mp_id: str | None = None) -> None:
        if mp_id:
            self.injected_anomalies.pop(mp_id, None)
        else:
            self.injected_anomalies.clear()

    def generate_batch(self) -> List[Dict[str, Any]]:
        self._step += 1
        now = datetime.now(timezone.utc).isoformat()
        wave = math.sin(self._step * 0.35)
        batch = []

        for base in SENSOR_BASELINES:
            mp = base["mp_id"]
            deltas = self.injected_anomalies.get(mp, {})
            ph = base["ph"] + 0.06 * wave + self._rng.uniform(-0.05, 0.05) + deltas.get("ph", 0.0)
            turb = max(0.05, base["turbidity"] + 0.04 * abs(wave) + self._rng.uniform(-0.04, 0.05) + deltas.get("turbidity", 0.0))
            tds = max(40.0, base["tds"] + 7.5 * wave + self._rng.uniform(-6.0, 6.0) + deltas.get("tds", 0.0))
            flow = max(0.5, base["flow_rate"] + 2.8 * wave + self._rng.uniform(-1.5, 1.5) + deltas.get("flow_rate", 0.0))

            batch.append(
                {
                    "sensor_id": base["sensor_id"],
                    "mp_id": mp,
                    "node_id": base["node_id"],
                    "label": base["label"],
                    "ph": round(ph, 2),
                    "turbidity": round(turb, 2),
                    "tds": round(tds, 1),
                    "flow_rate": round(flow, 1),
                    "timestamp": now,
                    "source": "simulated",
                }
            )
        return batch

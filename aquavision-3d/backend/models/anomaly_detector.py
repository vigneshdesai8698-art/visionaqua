"""Scikit-learn powered anomaly detection engine for AQUAVISION 3D.

Combines:
1. Unsupervised IsolationForest trained on water_quality_sample.csv (scaled features)
2. Configurable screening threshold checks (normal / warning / critical)
3. Temporal rate-of-change (drift/spike) analysis against recent readings per monitoring point
4. Plain-English explanations & downstream network impact estimation

Note: Anomaly detection identifies unusual sensor patterns ONLY and does NOT confirm
actual contamination or verify drinking-water safety.
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import f1_score, precision_score, recall_score
from sklearn.preprocessing import StandardScaler

from config import AI_CONTAMINATION_RATE, MODEL_CACHE_PATH, SAMPLE_CSV_PATH, THRESHOLDS

FEATURES = ["ph", "turbidity", "tds", "flow_rate"]


class WaterAnomalyDetector:
    def __init__(
        self,
        sample_csv_path: Path = SAMPLE_CSV_PATH,
        model_cache_path: Path = MODEL_CACHE_PATH,
        contamination_rate: float = AI_CONTAMINATION_RATE,
    ):
        self.sample_csv_path = sample_csv_path
        self.model_cache_path = model_cache_path
        self.contamination_rate = contamination_rate
        self.scaler: Optional[StandardScaler] = None
        self.model: Optional[IsolationForest] = None
        self.feature_stats: Dict[str, Dict[str, float]] = {}
        self.training_metrics: Dict[str, Any] = {}
        self._load_or_train()

    def _load_or_train(self) -> None:
        if self.model_cache_path.exists():
            try:
                bundle = joblib.load(self.model_cache_path)
                self.scaler = bundle["scaler"]
                self.model = bundle["model"]
                self.feature_stats = bundle["feature_stats"]
                self.training_metrics = bundle["training_metrics"]
                return
            except Exception:
                pass
        self.train()

    def train(self) -> Dict[str, Any]:
        if not self.sample_csv_path.exists():
            from generate_dataset import generate_dataset
            generate_dataset()

        df = pd.read_csv(self.sample_csv_path)
        X_raw = df[FEATURES].astype(float).values

        self.scaler = StandardScaler()
        X_scaled = self.scaler.fit_transform(X_raw)

        # Estimate contamination strictly bounded for IsolationForest
        rate = min(max(self.contamination_rate, 0.01), 0.25)
        self.model = IsolationForest(
            n_estimators=200,
            contamination=rate,
            random_state=42,
            n_jobs=1,
        )
        self.model.fit(X_scaled)

        # Compute summary stats from dataset (used for honest z-score explanations)
        self.feature_stats = {}
        for col in FEATURES:
            vals = df[col].astype(float)
            self.feature_stats[col] = {
                "mean": round(float(vals.mean()), 3),
                "std": round(float(max(vals.std(), 1e-4)), 3),
                "p05": round(float(vals.quantile(0.05)), 3),
                "p95": round(float(vals.quantile(0.95)), 3),
            }

        # Evaluate model honestly against labeled synthetic ground truth in the sample CSV
        preds = (self.model.predict(X_scaled) == -1).astype(int)
        metrics: Dict[str, Any] = {
            "algorithm": "IsolationForest (scikit-learn)",
            "n_estimators": 200,
            "contamination_param": rate,
            "features": FEATURES,
            "training_samples": int(len(df)),
            "flagged_in_training": int(preds.sum()),
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "dataset_file": self.sample_csv_path.name,
            "evaluation_note": (
                "Metrics are computed on the bundled labeled demonstration dataset "
                "(water_quality_sample.csv), not field-verified utility water samples."
            ),
        }

        if "is_labeled_anomaly" in df.columns:
            y_true = df["is_labeled_anomaly"].astype(int).values
            metrics["labeled_anomalies_in_dataset"] = int(y_true.sum())
            metrics["precision_on_sample"] = round(float(precision_score(y_true, preds, zero_division=0)), 3)
            metrics["recall_on_sample"] = round(float(recall_score(y_true, preds, zero_division=0)), 3)
            metrics["f1_on_sample"] = round(float(f1_score(y_true, preds, zero_division=0)), 3)

        self.training_metrics = metrics
        self.model_cache_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(
            {
                "scaler": self.scaler,
                "model": self.model,
                "feature_stats": self.feature_stats,
                "training_metrics": self.training_metrics,
            },
            self.model_cache_path,
        )
        return self.training_metrics

    def _score_to_probability_pct(self, decision_score: float) -> float:
        """Convert IsolationForest decision_function (negative = more anomalous) to a 0-100 risk index."""
        # Typical scores fall around [-0.25, +0.20]
        scaled = 1.0 / (1.0 + np.exp(16.0 * (decision_score + 0.02)))
        return round(float(np.clip(scaled * 100.0, 0.0, 100.0)), 1)

    def _check_thresholds(self, reading: Dict[str, Any]) -> Tuple[List[Dict[str, Any]], int]:
        findings: List[Dict[str, Any]] = []
        severity_rank = 0  # 0=normal, 1=warning, 2=critical

        for key, cfg in THRESHOLDS.items():
            val = float(reading[key])
            if val < cfg["warning_min"] or val > cfg["warning_max"]:
                severity_rank = max(severity_rank, 2)
                direction = "below" if val < cfg["warning_min"] else "above"
                bound = cfg["warning_min"] if direction == "below" else cfg["warning_max"]
                findings.append(
                    {
                        "parameter": key,
                        "label": cfg["label"],
                        "value": val,
                        "unit": cfg["unit"],
                        "level": "critical",
                        "message": f"{cfg['label']} ({val} {cfg['unit']}) is critically {direction} threshold ({bound} {cfg['unit']}).",
                    }
                )
            elif val < cfg["normal_min"] or val > cfg["normal_max"]:
                severity_rank = max(severity_rank, 1)
                direction = "below" if val < cfg["normal_min"] else "above"
                bound = cfg["normal_min"] if direction == "below" else cfg["normal_max"]
                findings.append(
                    {
                        "parameter": key,
                        "label": cfg["label"],
                        "value": val,
                        "unit": cfg["unit"],
                        "level": "warning",
                        "message": f"{cfg['label']} ({val} {cfg['unit']}) is {direction} normal screening range ({cfg['normal_min']}–{cfg['normal_max']} {cfg['unit']}).",
                    }
                )
        return findings, severity_rank

    def _check_drift(
        self, reading: Dict[str, Any], previous_reading: Optional[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        if not previous_reading:
            return []
        drifts = []
        for key, cfg in THRESHOLDS.items():
            cur = float(reading[key])
            prev = float(previous_reading.get(key, cur))
            delta = cur - prev
            if abs(delta) >= cfg["max_delta"]:
                drifts.append(
                    {
                        "parameter": key,
                        "label": cfg["label"],
                        "previous": prev,
                        "current": cur,
                        "delta": round(delta, 2),
                        "unit": cfg["unit"],
                        "message": f"Sudden {cfg['label']} shift of {delta:+.2f} {cfg['unit']} compared to previous reading ({prev} → {cur}).",
                    }
                )
        return drifts

    def analyze_reading(
        self,
        reading: Dict[str, Any],
        previous_reading: Optional[Dict[str, Any]] = None,
        downstream_info: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Run IsolationForest + threshold + drift analysis on a single reading."""
        x = np.array([[float(reading[f]) for f in FEATURES]], dtype=float)
        x_scaled = self.scaler.transform(x)
        raw_pred = int(self.model.predict(x_scaled)[0])  # -1 anomaly, 1 normal
        decision_score = float(self.model.decision_function(x_scaled)[0])
        ai_anomaly_score = self._score_to_probability_pct(decision_score)

        threshold_findings, threshold_rank = self._check_thresholds(reading)
        drift_findings = self._check_drift(reading, previous_reading)

        # Compute z-scores relative to sample baseline for explainability
        z_scores = {}
        contributors = []
        for col in FEATURES:
            val = float(reading[col])
            mean = self.feature_stats[col]["mean"]
            std = self.feature_stats[col]["std"]
            z = (val - mean) / std
            z_scores[col] = round(float(z), 2)
            if abs(z) >= 1.8:
                contributors.append(
                    {
                        "parameter": col,
                        "label": THRESHOLDS[col]["label"],
                        "z_score": round(float(z), 2),
                        "baseline_mean": mean,
                        "value": val,
                        "unit": THRESHOLDS[col]["unit"],
                    }
                )

        contributors.sort(key=lambda c: abs(c["z_score"]), reverse=True)

        # Fuse model output, threshold checks, and temporal drift into honest status
        ml_flagged = raw_pred == -1
        if threshold_rank == 2 or (ml_flagged and ai_anomaly_score >= 78.0):
            status = "critical"
            severity = "High"
        elif threshold_rank == 1 or ml_flagged or len(drift_findings) > 0:
            status = "warning"
            severity = "Moderate"
        else:
            status = "normal"
            severity = "Low"

        # Build plain-English explanation
        explanation_parts: List[str] = []
        if status == "normal":
            explanation_parts.append(
                "Reading falls within normal screening ranges and matches expected multi-parameter patterns."
            )
        else:
            if threshold_findings:
                explanation_parts.append(threshold_findings[0]["message"])
            if len(threshold_findings) > 1:
                explanation_parts.append(
                    f"{len(threshold_findings) - 1} additional parameter(s) also exceeded normal bounds."
                )
            if ml_flagged:
                explanation_parts.append(
                    f"IsolationForest flagged this combination as statistically unusual (decision score {decision_score:.3f}, anomaly index {ai_anomaly_score}/100)."
                )
            if drift_findings:
                explanation_parts.append(drift_findings[0]["message"])
            if contributors and not threshold_findings:
                top = contributors[0]
                explanation_parts.append(
                    f"Primary deviation: {top['label']} is {top['z_score']:+.1f}σ from the dataset baseline ({top['baseline_mean']} {top['unit']})."
                )
            explanation_parts.append(
                "This indicates an anomaly requiring physical inspection — it is not confirmed contamination."
            )

        recommended_actions = []
        if status == "critical":
            recommended_actions = [
                f"Dispatch technician to inspect monitoring point {reading.get('mp_id')} and collect a grab sample for lab testing.",
                "Verify sensor calibration to rule out probe drift or air bubbles.",
                "Run a hypothetical isolation scenario in the Simulation Centre before closing any live valve.",
            ]
        elif status == "warning":
            recommended_actions = [
                f"Increase monitoring cadence at {reading.get('mp_id')} and verify upstream tank readings.",
                "Compare against recent trend chart to determine if reading is transient or sustained.",
            ]
        else:
            recommended_actions = ["Continue routine automated monitoring."]

        return {
            "sensor_id": reading.get("sensor_id"),
            "mp_id": reading.get("mp_id"),
            "node_id": reading.get("node_id"),
            "timestamp": reading.get("timestamp"),
            "source": reading.get("source", "simulated"),
            "status": status,
            "severity": severity,
            "classification": (
                "Confirmed Contamination"
                if False
                else ("Anomaly Detected — Inspection Recommended" if status != "normal" else "Nominal Pattern")
            ),
            "ml_flagged": ml_flagged,
            "decision_score": round(decision_score, 4),
            "anomaly_score": ai_anomaly_score,
            "z_scores": z_scores,
            "top_contributors": contributors[:3],
            "threshold_findings": threshold_findings,
            "drift_findings": drift_findings,
            "explanation": " ".join(explanation_parts),
            "recommended_actions": recommended_actions,
            "downstream_impact": downstream_info or {},
            "model_metadata": {
                "algorithm": self.training_metrics.get("algorithm"),
                "training_samples": self.training_metrics.get("training_samples"),
            },
        }

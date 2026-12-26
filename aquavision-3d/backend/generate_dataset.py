"""Generates a deterministic, realistic sample water-quality dataset for AI training & testing."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import pandas as pd

OUTPUT_PATH = Path(__file__).resolve().parent / "data" / "water_quality_sample.csv"

MONITORING_POINTS = [
    ("SEN-01", "MP-01", "NODE_CITY_MAIN", 7.22, 0.32, 235.0, 94.0),
    ("SEN-02", "MP-02", "NODE_UG_TANK", 7.20, 0.38, 240.0, 91.0),
    ("SEN-03", "MP-03", "NODE_JCT_BASE", 7.18, 0.40, 242.0, 90.0),
    ("SEN-04", "MP-04", "NODE_OH_TANK_W", 7.25, 0.42, 248.0, 48.0),
    ("SEN-05", "MP-05", "NODE_OH_TANK_E", 7.24, 0.41, 246.0, 30.0),
    ("SEN-06", "MP-06", "NODE_F3_HUB", 7.21, 0.44, 247.0, 76.0),
    ("SEN-07", "MP-07", "NODE_F2_HUB", 7.19, 0.46, 250.0, 52.0),
    ("SEN-08", "MP-08", "NODE_F1_HUB", 7.17, 0.48, 252.0, 25.0),
]


def generate_dataset(rows_per_sensor: int = 120) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    start_time = datetime.now(timezone.utc) - timedelta(hours=rows_per_sensor * 0.25)
    records = []

    for sensor_id, mp_id, node_id, base_ph, base_turb, base_tds, base_flow in MONITORING_POINTS:
        for i in range(rows_per_sensor):
            ts = start_time + timedelta(minutes=15 * i)
            diurnal = np.sin(2 * np.pi * (i / 96.0))
            ph = base_ph + 0.08 * diurnal + rng.normal(0, 0.06)
            turbidity = max(0.08, base_turb + 0.06 * abs(diurnal) + rng.normal(0, 0.05))
            tds = max(90.0, base_tds + 12.0 * diurnal + rng.normal(0, 8.0))
            flow_rate = max(5.0, base_flow * (1.0 + 0.14 * diurnal) + rng.normal(0, 2.2))
            is_anomaly = 0
            label = "normal"

            # Inject deterministic labeled anomalies for realistic model evaluation
            if mp_id == "MP-02" and 82 <= i <= 87:
                # Sediment / turbidity spike + slight pH drop in underground tank
                turbidity += 5.2 + (i - 82) * 0.6
                ph -= 0.95
                tds += 180.0
                is_anomaly = 1
                label = "turbidity_and_tds_spike"
            elif mp_id == "MP-04" and 95 <= i <= 99:
                # Alkaline shift in overhead tank A
                ph += 2.05
                tds += 240.0
                turbidity += 1.9
                is_anomaly = 1
                label = "alkaline_shift"
            elif mp_id == "MP-06" and 60 <= i <= 63:
                # Sudden pressure/flow drop + minor turbidity disturbance
                flow_rate *= 0.25
                turbidity += 2.4
                is_anomaly = 1
                label = "flow_drop_disturbance"
            elif mp_id == "MP-01" and 108 <= i <= 111:
                # Municipal inlet dissolved solids surge
                tds += 420.0
                ph -= 1.35
                turbidity += 3.8
                is_anomaly = 1
                label = "inlet_quality_surge"

            records.append(
                {
                    "timestamp": ts.isoformat(),
                    "sensor_id": sensor_id,
                    "mp_id": mp_id,
                    "node_id": node_id,
                    "ph": round(float(ph), 2),
                    "turbidity": round(float(turbidity), 2),
                    "tds": round(float(tds), 1),
                    "flow_rate": round(float(flow_rate), 1),
                    "source": "simulated",
                    "ground_truth_label": label,
                    "is_labeled_anomaly": is_anomaly,
                }
            )

    df = pd.DataFrame(records).sort_values(["timestamp", "mp_id"]).reset_index(drop=True)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False)
    print(f"Generated {len(df)} sample rows -> {OUTPUT_PATH}")
    return df


if __name__ == "__main__":
    generate_dataset()

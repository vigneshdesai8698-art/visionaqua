import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
TOPOLOGY_PATH = DATA_DIR / "network_topology.json"
SAMPLE_CSV_PATH = DATA_DIR / "water_quality_sample.csv"
MODEL_CACHE_PATH = DATA_DIR / "isolation_forest_model.joblib"
LOCAL_DB_PATH = DATA_DIR / "local_store.json"

FLASK_PORT = int(os.getenv("FLASK_PORT", "5000"))
FLASK_DEBUG = os.getenv("FLASK_ENV", "development").lower() == "development"
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

FIREBASE_CREDENTIALS_PATH = os.getenv("FIREBASE_CREDENTIALS_PATH", "").strip()
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip()

AI_CONTAMINATION_RATE = float(os.getenv("AI_CONTAMINATION_RATE", "0.025"))
SENSOR_OFFLINE_SECONDS = int(os.getenv("SENSOR_OFFLINE_SECONDS", "120"))

# Configurable screening thresholds (for anomaly alerting ONLY — NOT a drinking-water safety certification)
THRESHOLDS = {
    "ph": {
        "unit": "pH",
        "normal_min": 6.5,
        "normal_max": 8.5,
        "warning_min": 6.0,
        "warning_max": 9.0,
        "max_delta": 0.45,
        "label": "pH Level",
    },
    "turbidity": {
        "unit": "NTU",
        "normal_min": 0.0,
        "normal_max": 1.0,
        "warning_min": 0.0,
        "warning_max": 4.0,
        "max_delta": 1.2,
        "label": "Turbidity",
    },
    "tds": {
        "unit": "ppm",
        "normal_min": 80.0,
        "normal_max": 500.0,
        "warning_min": 50.0,
        "warning_max": 750.0,
        "max_delta": 110.0,
        "label": "Total Dissolved Solids (TDS)",
    },
    "flow_rate": {
        "unit": "L/min",
        "normal_min": 8.0,
        "normal_max": 140.0,
        "warning_min": 3.0,
        "warning_max": 180.0,
        "max_delta": 35.0,
        "label": "Flow Rate",
    },
}

DISCLAIMER_TEXT = (
    "Screening indicators (pH, turbidity, TDS, and flow rate) detect unusual changes "
    "but cannot alone confirm microbiological or chemical drinking-water safety. "
    "Simulation results are model-based estimates, not verified real-world predictions."
)

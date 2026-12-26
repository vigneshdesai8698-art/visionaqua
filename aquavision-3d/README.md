# AQUAVISION 3D

**AI-Powered Water Distribution Digital Twin and Contamination Prediction System**

AQUAVISION 3D is a complete, interactive hackathon application combining **React + Three.js (React Three Fiber)**, **Python Flask REST API**, **Scikit-learn (`IsolationForest`)**, **graph-based network propagation**, **Firebase Firestore** (with automatic local JSON persistence fallback), and **ESP32 IoT telemetry integration**.

> **Important Scientific & Safety Disclaimers**
> - Screening indicators (`pH`, `turbidity`, `TDS`, and `flow rate`) detect unusual shifts and anomalies, **but cannot alone confirm microbiological or chemical drinking-water safety**.
> - **Anomaly detection is not confirmed contamination.** Flagged readings require physical inspection and laboratory verification.
> - **Contamination simulations are hypothetical model-based estimates** using directed pipe connectivity, configured lengths, nominal velocities, and tank residence assumptions — not verified real-world predictions.
> - When physical ESP32 hardware is absent, the platform runs in clearly labeled **Simulated Demonstration Mode**.

---

## Project Structure

```text
aquavision-3d/
├── backend/
│   ├── app.py                        # Flask entry point & CORS setup
│   ├── config.py                     # Env config & screening thresholds
│   ├── generate_dataset.py           # Deterministic sample dataset generator
│   ├── requirements.txt              # Python dependencies
│   ├── .env.example                  # Environment variables template
│   ├── data/
│   │   ├── network_topology.json     # Shared single-source-of-truth 3D & graph topology
│   │   └── water_quality_sample.csv  # Labeled demonstration dataset (960 rows)
│   ├── models/
│   │   └── anomaly_detector.py       # Scikit-learn IsolationForest + threshold + drift engine
│   ├── simulation/
│   │   └── network_simulator.py      # Directed graph Dijkstra travel-time & isolation comparator
│   ├── services/
│   │   ├── database.py               # Firebase Firestore + local JSON fallback
│   │   └── sensor_simulator.py       # Clearly labeled simulated ESP32 data generator
│   └── routes/
│       └── api.py                    # REST API endpoints with validation
├── frontend/
│   ├── package.json
│   ├── vite.config.js                # Proxies /api -> http://127.0.0.1:5000
│   ├── tailwind.config.js
│   ├── .env.example
│   └── src/
│       ├── components/
│       │   ├── three/                # R3F 3D building cutaway, transparent pipes, flow particles, plume
│       │   └── ...                   # Sidebar, TopBar, Notifications, Badges, Banners
│       ├── pages/                    # All 7 functional pages
│       └── services/api.js
├── iot/
│   ├── esp32_aquavision.ino          # Complete ESP32 Arduino sketch
│   └── README_IOT.md                 # Wiring & REST JSON specification
└── README.md
```

---

## Quick Start

### 1. Backend Setup (Python Flask + Scikit-learn)

```powershell
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
python generate_dataset.py
python app.py
```

The API starts at `http://localhost:5000`.
By default, if `FIREBASE_CREDENTIALS_PATH` is left blank in `.env`, the backend uses a local JSON store (`backend/data/local_store.json`) so you can run the hackathon demo immediately with zero external setup.

#### Optional: Enable Firebase Firestore
1. Install `firebase-admin`: `pip install firebase-admin`
2. Place your Firebase Admin service-account JSON outside source control.
3. Set `FIREBASE_CREDENTIALS_PATH` and `FIREBASE_PROJECT_ID` in `backend/.env`.
4. Never commit `.env` or private keys, and never place database credentials in `frontend/`.

### 2. Frontend Setup (React + Vite + Tailwind + Three.js)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to the Flask backend on port `5000`.

### 3. Build Frontend for Production

```powershell
cd frontend
npm run build
```

---

## Key REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, storage mode, and AI model metrics |
| `GET` | `/api/network` | Full 3D & graph topology (`nodes`, `edges`, `event_profiles`) |
| `POST` | `/api/readings` | ESP32 IoT ingestion endpoint (validated structured JSON) |
| `GET` | `/api/readings/latest` | Latest readings & AI status per monitoring point |
| `GET` | `/api/readings/history?mp_id=MP-02&limit=40` | Historical readings for Recharts |
| `GET` | `/api/sensors/status` | Online/offline status & last seen info |
| `POST` | `/api/sensors/<mp_id>/toggle-connection` | Simulate sensor disconnect/reconnect alerts |
| `POST` | `/api/simulate/tick` | Generate one simulated reading batch |
| `POST` | `/api/simulate/inject-sensor-anomaly` | Inject or clear simulated abnormal signature |
| `GET` | `/api/ai/analyze` | Ranked IsolationForest anomaly results & explanations |
| `POST` | `/api/ai/analyze` | Score custom reading payload in real time |
| `POST` | `/api/ai/retrain` | Retrain IsolationForest on sample CSV |
| `POST` | `/api/simulations` | Run graph-based propagation & optional valve isolation comparison |
| `GET` | `/api/reports/summary` | Full analytics summary for Reports page & exports |

---

## Hackathon Live Demo Workflow

1. Start both backend (`python app.py`) and frontend (`npm run dev`).
2. On the **Overview** page, rotate/inspect the live 3D preview and review monitoring KPIs.
3. Click **Hackathon Demo Mode** in the top bar (or navigate to **Simulation Centre**):
   - Injects a hypothetical abnormal event at `MP-02` (Underground Tank UG-1).
   - Opens the **Simulation Centre** and animates the colored plume moving through the connected underground pipes, pumps, vertical risers, overhead tanks, downcomer, and floor outlets.
   - Use **Play / Pause**, **Reset**, and the **Timeline Scrubber** to walk judges through arrival times.
   - Toggle **With Isolation** to compare Baseline vs. **Roof Downcomer Valve (V-RD)** (shielding all 7 main building outlets!) or try **West Riser Valve (V-RW)** to demonstrate why bypass paths through the East Riser matter.
4. Show **Live Monitoring** charts, **AI Predictions** real scikit-learn metrics & custom tester, **Sensor Management** live REST ingestion (`POST /api/readings`), and **Reports & Analytics** CSV/JSON export.

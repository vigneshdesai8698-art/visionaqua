"""Persistence layer supporting Firebase Firestore with automatic local JSON fallback.

Never exposes credentials to the frontend. If FIREBASE_CREDENTIALS_PATH is not configured
or firebase-admin is unavailable, the backend transparently uses a local JSON store so the
application works immediately for demonstrations while clearly reporting storage mode.
"""
from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from config import FIREBASE_CREDENTIALS_PATH, FIREBASE_PROJECT_ID, LOCAL_DB_PATH


class DatabaseService:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.mode = "local_json_fallback"
        self.firestore_client = None
        self.store: Dict[str, List[Dict[str, Any]]] = {
            "readings": [],
            "alerts": [],
            "simulations": [],
        }
        self._init_firebase_or_fallback()

    def _init_firebase_or_fallback(self) -> None:
        if FIREBASE_CREDENTIALS_PATH:
            cred_path = Path(FIREBASE_CREDENTIALS_PATH)
            if cred_path.exists():
                try:
                    import firebase_admin
                    from firebase_admin import credentials, firestore

                    if not firebase_admin._apps:
                        cred = credentials.Certificate(str(cred_path))
                        options = {"projectId": FIREBASE_PROJECT_ID} if FIREBASE_PROJECT_ID else None
                        firebase_admin.initialize_app(cred, options)
                    self.firestore_client = firestore.client()
                    self.mode = "firebase_firestore"
                    return
                except Exception as exc:
                    print(f"[DatabaseService] Firebase init failed, using local fallback: {exc}")

        self._load_local()

    def _load_local(self) -> None:
        if LOCAL_DB_PATH.exists():
            try:
                with open(LOCAL_DB_PATH, "r", encoding="utf-8") as f:
                    loaded = json.load(f)
                for key in ("readings", "alerts", "simulations"):
                    if isinstance(loaded.get(key), list):
                        self.store[key] = loaded[key]
            except Exception as exc:
                print(f"[DatabaseService] Could not load local store: {exc}")

    def _save_local(self) -> None:
        LOCAL_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        # Keep store compact
        self.store["readings"] = self.store["readings"][-1200:]
        self.store["alerts"] = self.store["alerts"][-300:]
        self.store["simulations"] = self.store["simulations"][-100:]
        with open(LOCAL_DB_PATH, "w", encoding="utf-8") as f:
            json.dump(self.store, f, indent=2)

    def get_status(self) -> Dict[str, Any]:
        return {
            "mode": self.mode,
            "label": "Firebase Firestore" if self.mode == "firebase_firestore" else "Local JSON Store (Firestore Ready)",
            "readings_count": len(self.store["readings"]) if self.mode != "firebase_firestore" else None,
            "alerts_count": len(self.store["alerts"]) if self.mode != "firebase_firestore" else None,
            "simulations_count": len(self.store["simulations"]) if self.mode != "firebase_firestore" else None,
        }

    def save_reading(self, reading: Dict[str, Any]) -> Dict[str, Any]:
        record = {**reading, "saved_at": datetime.now(timezone.utc).isoformat()}
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                self.firestore_client.collection("sensor_readings").add(record)
                return record
            except Exception as exc:
                print(f"[DatabaseService] Firestore write failed: {exc}")
        with self._lock:
            self.store["readings"].append(record)
            self._save_local()
        return record

    def get_readings(
        self,
        mp_id: Optional[str] = None,
        sensor_id: Optional[str] = None,
        limit: int = 120,
    ) -> List[Dict[str, Any]]:
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                from firebase_admin import firestore as fs

                q = self.firestore_client.collection("sensor_readings")
                if mp_id:
                    q = q.where("mp_id", "==", mp_id)
                if sensor_id:
                    q = q.where("sensor_id", "==", sensor_id)
                docs = q.order_by("timestamp", direction=fs.Query.DESCENDING).limit(limit).stream()
                return [d.to_dict() for d in docs][::-1]
            except Exception as exc:
                print(f"[DatabaseService] Firestore read failed: {exc}")
        with self._lock:
            items = list(self.store["readings"])
        if mp_id:
            items = [r for r in items if r.get("mp_id") == mp_id]
        if sensor_id:
            items = [r for r in items if r.get("sensor_id") == sensor_id]
        return items[-limit:]

    def save_alert(self, alert: Dict[str, Any]) -> Dict[str, Any]:
        record = {
            **alert,
            "id": alert.get("id") or f"ALT-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "created_at": alert.get("created_at") or datetime.now(timezone.utc).isoformat(),
        }
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                self.firestore_client.collection("alerts").document(record["id"]).set(record)
                return record
            except Exception as exc:
                print(f"[DatabaseService] Firestore alert write failed: {exc}")
        with self._lock:
            self.store["alerts"].append(record)
            self._save_local()
        return record

    def get_alerts(self, limit: int = 50) -> List[Dict[str, Any]]:
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                from firebase_admin import firestore as fs

                docs = (
                    self.firestore_client.collection("alerts")
                    .order_by("created_at", direction=fs.Query.DESCENDING)
                    .limit(limit)
                    .stream()
                )
                return [d.to_dict() for d in docs]
            except Exception as exc:
                print(f"[DatabaseService] Firestore alert read failed: {exc}")
        with self._lock:
            return list(reversed(self.store["alerts"][-limit:]))

    def save_simulation(self, sim: Dict[str, Any]) -> Dict[str, Any]:
        record = {
            **sim,
            "id": sim.get("id") or f"SIM-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                self.firestore_client.collection("simulations").document(record["id"]).set(record)
                return record
            except Exception as exc:
                print(f"[DatabaseService] Firestore simulation write failed: {exc}")
        with self._lock:
            self.store["simulations"].append(record)
            self._save_local()
        return record

    def get_simulations(self, limit: int = 30) -> List[Dict[str, Any]]:
        if self.mode == "firebase_firestore" and self.firestore_client:
            try:
                from firebase_admin import firestore as fs

                docs = (
                    self.firestore_client.collection("simulations")
                    .order_by("created_at", direction=fs.Query.DESCENDING)
                    .limit(limit)
                    .stream()
                )
                return [d.to_dict() for d in docs]
            except Exception as exc:
                print(f"[DatabaseService] Firestore sim read failed: {exc}")
        with self._lock:
            return list(reversed(self.store["simulations"][-limit:]))

"""Graph-based water distribution network propagation simulator.

Models directed pipe connectivity, pipe length, flow velocity, storage tank mixing delay,
and hypothetical valve/node isolation using Dijkstra's shortest-travel-time algorithm.

All outputs are clearly labeled as model-based hypothetical estimates under configurable
assumptions — NOT verified real-world hydraulic or contamination predictions.
"""
from __future__ import annotations

import heapq
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from config import TOPOLOGY_PATH


EVENT_PROFILES: Dict[str, Dict[str, Any]] = {
    "turbidity_spike": {
        "id": "turbidity_spike",
        "name": "Elevated Turbidity / Sediment Surge",
        "description": "Hypothetical resuspension or sediment ingress increasing cloudiness and particulate readings.",
        "color": "#f59e0b",
        "decay_per_100m": 0.08,
        "tank_mixing_delay_s": 14.0,
        "severity_label": "Moderate-High",
        "sample_deltas": {"turbidity": +6.4, "tds": +115.0, "ph": -0.35, "flow_rate": -4.0},
    },
    "chemical_shift": {
        "id": "chemical_shift",
        "name": "Abnormal pH / Chemical Shift",
        "description": "Hypothetical alkaline or acidic anomaly altering pH and dissolved solids indicators.",
        "color": "#ef4444",
        "decay_per_100m": 0.04,
        "tank_mixing_delay_s": 12.0,
        "severity_label": "High",
        "sample_deltas": {"turbidity": +2.1, "tds": +265.0, "ph": +2.15, "flow_rate": -2.0},
    },
    "dissolved_solids_surge": {
        "id": "dissolved_solids_surge",
        "name": "High TDS / Salinity Intrusion",
        "description": "Hypothetical increase in total dissolved solids indicative of ingress or treatment bypass.",
        "color": "#a855f7",
        "decay_per_100m": 0.03,
        "tank_mixing_delay_s": 10.0,
        "severity_label": "Moderate",
        "sample_deltas": {"turbidity": +1.3, "tds": +410.0, "ph": -0.55, "flow_rate": 0.0},
    },
    "pressure_backflow": {
        "id": "pressure_backflow",
        "name": "Low Flow / Possible Backflow Event",
        "description": "Hypothetical drop in flow velocity paired with abnormal indicator readings near a junction.",
        "color": "#fb7185",
        "decay_per_100m": 0.06,
        "tank_mixing_delay_s": 15.0,
        "severity_label": "High",
        "sample_deltas": {"turbidity": +4.2, "tds": +190.0, "ph": -0.9, "flow_rate": -38.0},
    },
}


class WaterNetworkSimulator:
    def __init__(self, topology_path: Path = TOPOLOGY_PATH):
        self.topology_path = topology_path
        self.topology = self._load_topology()
        self.nodes: Dict[str, Dict[str, Any]] = {n["id"]: n for n in self.topology["nodes"]}
        self.edges: Dict[str, Dict[str, Any]] = {e["id"]: e for e in self.topology["edges"]}
        self.mp_to_node: Dict[str, str] = {
            n["mp_id"]: n["id"] for n in self.topology["nodes"] if n.get("mp_id")
        }
        self.sensor_to_node: Dict[str, str] = {
            n["sensor_id"]: n["id"] for n in self.topology["nodes"] if n.get("sensor_id")
        }
        self.adjacency: Dict[str, List[Dict[str, Any]]] = {nid: [] for nid in self.nodes}
        for edge in self.topology["edges"]:
            self.adjacency[edge["from"]].append(edge)

    def _load_topology(self) -> Dict[str, Any]:
        with open(self.topology_path, "r", encoding="utf-8") as f:
            return json.load(f)

    def get_topology(self) -> Dict[str, Any]:
        return self.topology

    def get_event_profiles(self) -> List[Dict[str, Any]]:
        return list(EVENT_PROFILES.values())

    def resolve_node_id(self, identifier: str) -> Optional[str]:
        if identifier in self.nodes:
            return identifier
        if identifier in self.mp_to_node:
            return self.mp_to_node[identifier]
        if identifier in self.sensor_to_node:
            return self.sensor_to_node[identifier]
        return None

    def get_downstream_summary(self, identifier: str) -> Dict[str, Any]:
        start = self.resolve_node_id(identifier)
        if not start:
            return {"reachable_nodes": [], "affected_outlets": [], "affected_tanks": [], "estimated_occupants": 0}
        result = self._propagate(start_node=start, event_id="turbidity_spike", isolated_nodes=set(), speed_multiplier=1.0)
        return {
            "source_node_id": start,
            "affected_node_ids": [n["node_id"] for n in result["node_arrivals"] if n["node_id"] != start],
            "affected_tanks": [t["name"] for t in result["summary"]["affected_tanks"]],
            "affected_outlets": [o["name"] for o in result["summary"]["affected_outlets"]],
            "estimated_occupants": result["summary"]["estimated_occupants_exposed"],
            "affected_pipe_count": result["summary"]["affected_pipe_count"],
        }

    def _propagate(
        self,
        start_node: str,
        event_id: str,
        isolated_nodes: Set[str],
        speed_multiplier: float = 1.0,
    ) -> Dict[str, Any]:
        profile = EVENT_PROFILES.get(event_id, EVENT_PROFILES["turbidity_spike"])
        effective_speed = max(0.2, min(float(speed_multiplier), 5.0))

        # Dijkstra over directed graph weighted by hydraulic travel time
        dist: Dict[str, float] = {}
        parent_edge: Dict[str, Tuple[str, Dict[str, Any]]] = {}
        concentration: Dict[str, float] = {}
        pq: List[Tuple[float, str]] = []

        if start_node in isolated_nodes:
            # Source itself is isolated at valve/pump before moving downstream
            dist[start_node] = 0.0
            concentration[start_node] = 1.0
        else:
            dist[start_node] = 0.0
            concentration[start_node] = 1.0
            heapq.heappush(pq, (0.0, start_node))

        while pq:
            t, u = heapq.heappop(pq)
            if t > dist.get(u, float("inf")):
                continue

            node_u = self.nodes[u]
            # Tanks introduce a mixing/residence delay before outflow carries the plume onward
            tank_delay = 0.0
            if u != start_node and node_u["type"] in ("underground_tank", "overhead_tank"):
                tank_delay = profile["tank_mixing_delay_s"] / effective_speed

            for edge in self.adjacency.get(u, []):
                v = edge["to"]
                if v in isolated_nodes:
                    # Blocked at the isolated node — plume reaches up to the valve inlet only
                    continue
                velocity = max(0.15, float(edge.get("velocity_mps", 0.8))) * effective_speed
                length = float(edge.get("length_m", 10.0))
                travel_time = length / velocity
                new_t = t + tank_delay + travel_time

                if new_t < dist.get(v, float("inf")):
                    dist[v] = new_t
                    parent_edge[v] = (u, edge)
                    decay = max(0.25, 1.0 - (length / 100.0) * profile["decay_per_100m"])
                    tank_dilution = 0.86 if node_u["type"] in ("underground_tank", "overhead_tank") else 1.0
                    concentration[v] = round(concentration[u] * decay * tank_dilution, 3)
                    heapq.heappush(pq, (new_t, v))

        # Compute edge propagation intervals (every outgoing edge from a reached, non-isolated node)
        edge_events = []
        for edge in self.topology["edges"]:
            u, v = edge["from"], edge["to"]
            if u in dist and u not in isolated_nodes:
                node_u = self.nodes[u]
                tank_delay = (
                    profile["tank_mixing_delay_s"] / effective_speed
                    if (u != start_node and node_u["type"] in ("underground_tank", "overhead_tank"))
                    else 0.0
                )
                velocity = max(0.15, float(edge.get("velocity_mps", 0.8))) * effective_speed
                travel_time = float(edge.get("length_m", 10.0)) / velocity
                start_t = dist[u] + tank_delay
                end_t = start_t + travel_time
                blocked = v in isolated_nodes
                edge_events.append(
                    {
                        "edge_id": edge["id"],
                        "name": edge["name"],
                        "from": u,
                        "to": v,
                        "start_time_s": round(start_t, 2),
                        "end_time_s": round(end_t, 2),
                        "duration_s": round(travel_time, 2),
                        "intensity": round(concentration.get(u, 0.8), 3),
                        "blocked_at_destination": blocked,
                        "zone": edge.get("zone"),
                    }
                )

        edge_events.sort(key=lambda x: (x["start_time_s"], x["edge_id"]))

        node_arrivals = []
        for nid, arrival_t in sorted(dist.items(), key=lambda kv: kv[1]):
            n = self.nodes[nid]
            node_arrivals.append(
                {
                    "node_id": nid,
                    "name": n["name"],
                    "type": n["type"],
                    "floor": n.get("floor"),
                    "mp_id": n.get("mp_id"),
                    "arrival_time_s": round(arrival_t, 2),
                    "relative_intensity": round(concentration.get(nid, 1.0), 3),
                    "occupants": int(n.get("occupants", 0) or 0),
                }
            )

        affected_tanks = [na for na in node_arrivals if na["type"] in ("underground_tank", "overhead_tank")]
        affected_outlets = [na for na in node_arrivals if na["type"] == "outlet"]
        total_outlets = sum(1 for n in self.topology["nodes"] if n["type"] == "outlet")
        total_pipes = len(self.topology["edges"])
        occupants = sum(o["occupants"] for o in affected_outlets)
        max_duration = max((e["end_time_s"] for e in edge_events), default=0.0)
        total_duration = max(12.0, round(max_duration + 2.0, 2))

        timeline = []
        for na in node_arrivals:
            event_label = (
                "Event injected (hypothetical)"
                if na["node_id"] == start_node
                else f"Estimated arrival at {na['name']}"
            )
            timeline.append(
                {
                    "time_s": na["arrival_time_s"],
                    "node_id": na["node_id"],
                    "type": na["type"],
                    "title": event_label,
                    "intensity_pct": round(na["relative_intensity"] * 100),
                }
            )
        for iso in sorted(isolated_nodes):
            iso_node = self.nodes.get(iso)
            if iso_node:
                timeline.append(
                    {
                        "time_s": 0.0,
                        "node_id": iso,
                        "type": "isolation",
                        "title": f"Hypothetical isolation active at {iso_node['name']}",
                        "intensity_pct": 0,
                    }
                )
        timeline.sort(key=lambda item: item["time_s"])

        return {
            "source_node_id": start_node,
            "source_node_name": self.nodes[start_node]["name"],
            "event_profile": profile,
            "isolated_nodes": sorted(isolated_nodes),
            "speed_multiplier": effective_speed,
            "total_duration_s": total_duration,
            "node_arrivals": node_arrivals,
            "edge_events": edge_events,
            "timeline": timeline,
            "summary": {
                "affected_node_count": len(node_arrivals),
                "affected_pipe_count": len(edge_events),
                "total_pipes": total_pipes,
                "affected_tanks": affected_tanks,
                "affected_outlets": affected_outlets,
                "total_outlets": total_outlets,
                "estimated_occupants_exposed": occupants,
                "total_network_occupants": sum(int(n.get("occupants", 0) or 0) for n in self.topology["nodes"]),
                "network_impact_pct": round((len(affected_outlets) / max(1, total_outlets)) * 100, 1),
            },
        }

    def run_simulation(
        self,
        source_identifier: str,
        event_id: str = "turbidity_spike",
        isolation_node_id: Optional[str] = None,
        speed_multiplier: float = 1.0,
    ) -> Dict[str, Any]:
        start_node = self.resolve_node_id(source_identifier)
        if not start_node:
            raise ValueError(f"Unknown source monitoring point or node: {source_identifier}")
        if event_id not in EVENT_PROFILES:
            raise ValueError(f"Unknown event profile: {event_id}")

        baseline = self._propagate(
            start_node=start_node,
            event_id=event_id,
            isolated_nodes=set(),
            speed_multiplier=speed_multiplier,
        )

        intervention = None
        comparison = None
        if isolation_node_id:
            resolved_iso = self.resolve_node_id(isolation_node_id)
            if not resolved_iso:
                raise ValueError(f"Unknown isolation node: {isolation_node_id}")
            intervention = self._propagate(
                start_node=start_node,
                event_id=event_id,
                isolated_nodes={resolved_iso},
                speed_multiplier=speed_multiplier,
            )

            base_outlets = {o["node_id"] for o in baseline["summary"]["affected_outlets"]}
            int_outlets = {o["node_id"] for o in intervention["summary"]["affected_outlets"]}
            protected_outlets = sorted(base_outlets - int_outlets)

            base_occ = baseline["summary"]["estimated_occupants_exposed"]
            int_occ = intervention["summary"]["estimated_occupants_exposed"]
            occ_protected = max(0, base_occ - int_occ)

            reduction_pct = (
                round((len(protected_outlets) / len(base_outlets)) * 100, 1)
                if base_outlets
                else 0.0
            )

            comparison = {
                "isolation_node_id": resolved_iso,
                "isolation_node_name": self.nodes[resolved_iso]["name"],
                "baseline_outlets_affected": len(base_outlets),
                "isolated_outlets_affected": len(int_outlets),
                "outlets_protected": [self.nodes[nid]["name"] for nid in protected_outlets],
                "outlets_protected_ids": protected_outlets,
                "outlets_protected_count": len(protected_outlets),
                "baseline_occupants": base_occ,
                "isolated_occupants": int_occ,
                "occupants_protected": occ_protected,
                "impact_reduction_pct": reduction_pct,
                "baseline_pipes": baseline["summary"]["affected_pipe_count"],
                "isolated_pipes": intervention["summary"]["affected_pipe_count"],
            }

        return {
            "is_hypothetical": True,
            "model_type": "Directed Graph Hydraulic Travel-Time Estimate (Dijkstra)",
            "assumptions": {
                "steady_state_flow": True,
                "uniform_mixing_in_tanks": True,
                "instant_valve_closure": bool(isolation_node_id),
                "speed_multiplier": speed_multiplier,
                "disclaimer": (
                    "Hypothetical model-based propagation estimate using configured pipe lengths "
                    "and nominal velocities. Does not represent a verified real-world prediction."
                ),
            },
            "baseline": baseline,
            "intervention": intervention,
            "comparison": comparison,
        }

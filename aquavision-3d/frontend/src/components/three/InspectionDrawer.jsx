import React from 'react';
import { X, FlaskConical, ShieldAlert, Gauge, Droplets, Layers } from 'lucide-react';
import { StatusBadge } from '../StatusBadge.jsx';

export function InspectionDrawer({
  selectedItem,
  onClose,
  sensors = [],
  onSimulateFromNode,
  onIsolateNode,
}) {
  if (!selectedItem) return null;

  const isEdge = selectedItem.kind === 'edge';
  const item = selectedItem.data;
  const sensor =
    !isEdge && item.mp_id ? sensors.find((s) => s.mp_id === item.mp_id) : null;

  return (
    <div className="glass-panel w-full sm:w-80 p-4 space-y-3 border-cyan-400/35 shadow-glow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
            <Layers className="h-3 w-3" />
            {isEdge ? `Pipeline • ${item.zone}` : item.type.replace('_', ' ')}
          </span>
          <h3 className="mt-1.5 text-sm font-semibold text-white">{item.name}</h3>
          <p className="text-[11px] font-mono text-slate-400">
            {item.id}
            {item.mp_id ? ` • ${item.mp_id}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isEdge ? (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
            <p className="text-slate-400">Diameter</p>
            <p className="font-mono font-semibold text-white mt-0.5">{item.diameter_mm} mm</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
            <p className="text-slate-400">Length</p>
            <p className="font-mono font-semibold text-white mt-0.5">{item.length_m} m</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
            <p className="text-slate-400">Nominal Flow</p>
            <p className="font-mono font-semibold text-cyan-300 mt-0.5">{item.flow_lpm} L/min</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
            <p className="text-slate-400">Material</p>
            <p className="font-semibold text-white mt-0.5 truncate">{item.material}</p>
          </div>
          <div className="col-span-2 rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
            <p className="text-slate-400 flex items-center gap-1">
              <Gauge className="h-3.5 w-3.5 text-cyan-400" /> Flow Direction
            </p>
            <p className="font-mono text-[11px] text-cyan-200 mt-1 break-all">
              {item.from} → {item.to}
            </p>
          </div>
        </div>
      ) : (
        <>
          {item.description && (
            <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
          )}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
              <p className="text-slate-400">Level / Floor</p>
              <p className="font-semibold text-white mt-0.5">{item.floor}</p>
            </div>
            <div className="rounded-xl bg-[#071226]/80 p-2.5 border border-cyan-400/10">
              <p className="text-slate-400">
                {item.capacity_liters
                  ? 'Capacity'
                  : item.rated_flow_lpm
                    ? 'Rated Flow'
                    : item.occupants
                      ? 'Est. Occupants'
                      : 'Isolatable'}
              </p>
              <p className="font-mono font-semibold text-white mt-0.5">
                {item.capacity_liters
                  ? `${item.capacity_liters.toLocaleString()} L`
                  : item.rated_flow_lpm
                    ? `${item.rated_flow_lpm} L/min`
                    : item.occupants
                      ? `${item.occupants}`
                      : item.isolatable
                        ? 'Yes'
                        : 'No'}
              </p>
            </div>
          </div>

          {sensor?.last_reading && (
            <div className="rounded-xl border border-cyan-400/20 bg-[#071226]/90 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5" /> {sensor.sensor_id} Latest
                </span>
                <StatusBadge
                  status={
                    sensor.connection_status === 'offline' ? 'offline' : sensor.water_status
                  }
                  size="xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                <span className="text-slate-400">
                  pH: <strong className="text-white">{sensor.last_reading.ph}</strong>
                </span>
                <span className="text-slate-400">
                  Turb: <strong className="text-white">{sensor.last_reading.turbidity} NTU</strong>
                </span>
                <span className="text-slate-400">
                  TDS: <strong className="text-white">{sensor.last_reading.tds} ppm</strong>
                </span>
                <span className="text-slate-400">
                  Flow: <strong className="text-white">{sensor.last_reading.flow_rate} L/m</strong>
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                Source: {sensor.source === 'hardware' ? 'ESP32 Hardware' : 'Simulated Demo Data'} • AI Score: {sensor.anomaly_score}/100
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            {item.mp_id && onSimulateFromNode && (
              <button
                type="button"
                onClick={() => onSimulateFromNode(item.mp_id)}
                className="btn-primary w-full py-2 text-xs"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Simulate Event at {item.mp_id}
              </button>
            )}
            {item.isolatable && onIsolateNode && (
              <button
                type="button"
                onClick={() => onIsolateNode(item.id)}
                className="btn-danger w-full py-2 text-xs"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Test Hypothetical Isolation Here
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

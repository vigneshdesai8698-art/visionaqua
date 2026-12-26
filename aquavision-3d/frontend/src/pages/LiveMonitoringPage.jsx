import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Droplets,
  Gauge,
  Play,
  Pause,
  Sparkles,
  RotateCcw,
  Waves,
} from 'lucide-react';
import { api } from '../services/api.js';
import { MetricCard } from '../components/MetricCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { DataSourceBanner } from '../components/DataSourceBanner.jsx';

export function LiveMonitoringPage({
  sensors = [],
  dataMode,
  storageLabel,
  onDataUpdated,
}) {
  const [selectedMp, setSelectedMp] = useState('MP-02');
  const [history, setHistory] = useState([]);
  const [autoStream, setAutoStream] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadHistory = useCallback(async (mp) => {
    try {
      const res = await api.getHistory(mp, 40);
      const rows = (res.readings || []).map((r) => ({
        ...r,
        timeLabel: r.timestamp
          ? new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          : '',
      }));
      setHistory(rows);
    } catch (err) {
      setFeedback(`Could not load history: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    loadHistory(selectedMp);
  }, [selectedMp, loadHistory]);

  const handleTick = useCallback(async () => {
    setBusy(true);
    setFeedback('');
    try {
      await api.simulateTick();
      await onDataUpdated();
      await loadHistory(selectedMp);
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }, [onDataUpdated, loadHistory, selectedMp]);

  useEffect(() => {
    if (!autoStream) return;
    const timer = setInterval(handleTick, 4500);
    return () => clearInterval(timer);
  }, [autoStream, handleTick]);

  const handleInjectAnomaly = async () => {
    setBusy(true);
    try {
      await api.injectSensorAnomaly({ mp_id: selectedMp, event_id: 'turbidity_spike' });
      await onDataUpdated();
      await loadHistory(selectedMp);
      setFeedback(`Injected simulated turbidity/pH anomaly at ${selectedMp}.`);
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearAnomalies = async () => {
    setBusy(true);
    try {
      await api.injectSensorAnomaly({ clear: true });
      await onDataUpdated();
      await loadHistory(selectedMp);
      setFeedback('Cleared simulated anomalies — sensors returning to baseline.');
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const activeSensor = sensors.find((s) => s.mp_id === selectedMp) || sensors[0];
  const r = activeSensor?.last_reading;

  const charts = [
    { key: 'ph', title: 'pH Level Trend', unit: 'pH', color: '#38bdf8', min: 5, max: 10, refHigh: 8.5, refLow: 6.5 },
    { key: 'turbidity', title: 'Turbidity Trend', unit: 'NTU', color: '#f59e0b', min: 0, max: 'auto', refHigh: 1.0 },
    { key: 'tds', title: 'Total Dissolved Solids (TDS)', unit: 'ppm', color: '#a78bfa', min: 0, max: 'auto', refHigh: 500 },
    { key: 'flow_rate', title: 'Flow Rate Trend', unit: 'L/min', color: '#34d399', min: 0, max: 'auto', refHigh: null },
  ];

  return (
    <div className="space-y-5">
      <DataSourceBanner dataMode={dataMode} storageLabel={storageLabel} />

      {/* Control bar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="mp-select" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Monitoring Point:
          </label>
          <select
            id="mp-select"
            value={selectedMp}
            onChange={(e) => setSelectedMp(e.target.value)}
            className="input-dark w-auto min-w-[210px]"
          >
            {sensors.map((s) => (
              <option key={s.mp_id} value={s.mp_id}>
                {s.mp_id} — {s.label} ({s.water_status})
              </option>
            ))}
          </select>
          {activeSensor && (
            <StatusBadge
              status={
                activeSensor.connection_status === 'offline'
                  ? 'offline'
                  : activeSensor.water_status
              }
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoStream((a) => !a)}
            className={autoStream ? 'btn-danger py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
          >
            {autoStream ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoStream ? 'Stop Stream' : 'Auto-Stream (Sim)'}
          </button>
          <button type="button" onClick={handleTick} disabled={busy} className="btn-primary py-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            New Sim Reading
          </button>
          <button type="button" onClick={handleInjectAnomaly} disabled={busy} className="btn-secondary border-amber-400/40 text-amber-200 py-1.5 text-xs">
            <AlertTriangle className="h-3.5 w-3.5" />
            Inject Anomaly
          </button>
          <button type="button" onClick={handleClearAnomalies} disabled={busy} className="btn-secondary py-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Baseline
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Selected sensor live parameter cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="pH Level"
          value={r ? r.ph : '—'}
          unit="pH"
          subtitle="Normal range: 6.5 – 8.5"
          icon={Droplets}
          accent={r && (r.ph < 6.5 || r.ph > 8.5) ? 'rose' : 'cyan'}
        />
        <MetricCard
          title="Turbidity"
          value={r ? r.turbidity : '—'}
          unit="NTU"
          subtitle="Normal screening: ≤ 1.0 NTU"
          icon={Waves}
          accent={r && r.turbidity > 4 ? 'rose' : r && r.turbidity > 1 ? 'amber' : 'emerald'}
        />
        <MetricCard
          title="TDS"
          value={r ? r.tds : '—'}
          unit="ppm"
          subtitle="Normal screening: 80 – 500 ppm"
          icon={Activity}
          accent={r && r.tds > 750 ? 'rose' : r && r.tds > 500 ? 'amber' : 'violet'}
        />
        <MetricCard
          title="Flow Rate"
          value={r ? r.flow_rate : '—'}
          unit="L/min"
          subtitle={activeSensor?.source === 'hardware' ? 'ESP32 Hardware' : 'Simulated Demo Data'}
          icon={Gauge}
          accent="cyan"
        />
      </div>

      {/* Historical charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {charts.map((ch) => (
          <div key={ch.key} className="glass-panel p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">{ch.title}</h3>
              <span className="text-[11px] font-mono text-slate-400">
                {selectedMp} • {ch.unit}
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`grad-${ch.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={ch.color} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={ch.color} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="timeLabel" tick={{ fill: '#94a3b8', fontSize: 10 }} minTickGap={24} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} domain={[ch.min, ch.max]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#071226',
                      border: '1px solid rgba(56,211,255,0.35)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  {ch.refHigh != null && (
                    <ReferenceLine y={ch.refHigh} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.7} />
                  )}
                  {ch.refLow != null && (
                    <ReferenceLine y={ch.refLow} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.7} />
                  )}
                  <Area
                    type="monotone"
                    dataKey={ch.key}
                    stroke={ch.color}
                    strokeWidth={2}
                    fill={`url(#grad-${ch.key})`}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>

      {/* All monitoring points summary table */}
      <div className="glass-panel p-5 overflow-hidden">
        <h3 className="text-sm font-semibold text-white mb-3">All Monitoring Points</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-cyan-400/15 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 pr-4">MP / Sensor</th>
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5 pr-4">pH</th>
                <th className="py-2.5 pr-4">Turbidity</th>
                <th className="py-2.5 pr-4">TDS</th>
                <th className="py-2.5 pr-4">Flow</th>
                <th className="py-2.5 pr-4">Source</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyan-400/10">
              {sensors.map((s) => (
                <tr
                  key={s.mp_id}
                  onClick={() => setSelectedMp(s.mp_id)}
                  className={`cursor-pointer transition hover:bg-white/5 ${
                    selectedMp === s.mp_id ? 'bg-cyan-500/10' : ''
                  }`}
                >
                  <td className="py-2.5 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                    {s.mp_id} / {s.sensor_id}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-200 whitespace-nowrap">{s.label}</td>
                  <td className="py-2.5 pr-4 font-mono">{s.last_reading?.ph ?? '—'}</td>
                  <td className="py-2.5 pr-4 font-mono">{s.last_reading?.turbidity ?? '—'} NTU</td>
                  <td className="py-2.5 pr-4 font-mono">{s.last_reading?.tds ?? '—'} ppm</td>
                  <td className="py-2.5 pr-4 font-mono">{s.last_reading?.flow_rate ?? '—'} L/m</td>
                  <td className="py-2.5 pr-4">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {s.source === 'hardware' ? 'ESP32' : 'Simulated'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    <StatusBadge
                      status={s.connection_status === 'offline' ? 'offline' : s.water_status}
                      size="xs"
                    />
                  </td>
                  <td className="py-2.5 font-mono text-slate-400 whitespace-nowrap">
                    {s.last_reading?.timestamp
                      ? new Date(s.last_reading.timestamp).toLocaleTimeString()
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

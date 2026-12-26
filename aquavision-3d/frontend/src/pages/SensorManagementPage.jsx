import React, { useState } from 'react';
import { Cpu, Wifi, WifiOff, Send, Copy, Check, Code2 } from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { DataSourceBanner } from '../components/DataSourceBanner.jsx';

const SAMPLE_ESP32_JSON = `{
  "sensor_id": "SEN-01",
  "mp_id": "MP-01",
  "ph": 7.18,
  "turbidity": 0.39,
  "tds": 248.0,
  "flow_rate": 93.2,
  "source": "hardware"
}`;

export function SensorManagementPage({ sensors = [], dataMode, storageLabel, onDataUpdated }) {
  const [busyMp, setBusyMp] = useState(null);
  const [copied, setCopied] = useState(false);
  const [payloadForm, setPayloadForm] = useState({
    sensor_id: 'SEN-01',
    mp_id: 'MP-01',
    ph: '7.2',
    turbidity: '0.42',
    tds: '245',
    flow_rate: '92.5',
    source: 'simulated',
  });
  const [apiResp, setApiResp] = useState(null);
  const [apiErr, setApiErr] = useState('');

  const handleToggleConnection = async (mpId) => {
    setBusyMp(mpId);
    try {
      await api.toggleSensorConnection(mpId);
      await onDataUpdated();
    } catch (err) {
      setApiErr(err.message);
    } finally {
      setBusyMp(null);
    }
  };

  const handleSendReading = async (e) => {
    e.preventDefault();
    setApiErr('');
    setApiResp(null);
    try {
      const res = await api.submitReading({
        ...payloadForm,
        ph: Number(payloadForm.ph),
        turbidity: Number(payloadForm.turbidity),
        tds: Number(payloadForm.tds),
        flow_rate: Number(payloadForm.flow_rate),
        timestamp: new Date().toISOString(),
      });
      setApiResp(res);
      await onDataUpdated();
    } catch (err) {
      setApiErr(err.message);
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(SAMPLE_ESP32_JSON);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const online = sensors.filter((s) => s.connection_status === 'online').length;
  const offline = sensors.length - online;

  return (
    <div className="space-y-5">
      <DataSourceBanner dataMode={dataMode} storageLabel={storageLabel} />

      {/* Sensor Inventory Table */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Cpu className="h-5 w-5 text-cyan-400" />
            Connected IoT Monitoring Points ({online} Online • {offline} Offline)
          </h2>
          <span className="text-xs text-slate-400">
            Endpoint: <code className="text-cyan-300">POST /api/readings</code>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-cyan-400/15 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 pr-4">Sensor / MP</th>
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5 pr-4">Connection</th>
                <th className="py-2.5 pr-4">Water Status</th>
                <th className="py-2.5 pr-4">Data Source</th>
                <th className="py-2.5 pr-4">Latest Readings</th>
                <th className="py-2.5 pr-4">Last Seen</th>
                <th className="py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyan-400/10">
              {sensors.map((s) => {
                const isOnline = s.connection_status === 'online';
                return (
                  <tr key={s.mp_id} className="hover:bg-white/5">
                    <td className="py-3 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                      {s.sensor_id} <span className="text-slate-500">({s.mp_id})</span>
                    </td>
                    <td className="py-3 pr-4 text-slate-200 whitespace-nowrap">{s.label}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={s.connection_status} size="xs" />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={s.water_status} size="xs" />
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                          s.source === 'hardware'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-sky-500/15 text-sky-300 border border-sky-400/25'
                        }`}
                      >
                        {s.source === 'hardware' ? 'ESP32 Hardware' : 'Simulated Demo'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {s.last_reading
                        ? `pH ${s.last_reading.ph} | ${s.last_reading.turbidity} NTU | ${s.last_reading.tds} ppm | ${s.last_reading.flow_rate} L/m`
                        : '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-400 whitespace-nowrap">
                      {s.last_reading?.timestamp
                        ? new Date(s.last_reading.timestamp).toLocaleTimeString()
                        : '—'}
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        disabled={busyMp === s.mp_id}
                        onClick={() => handleToggleConnection(s.mp_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/25 bg-[#071226] px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
                      >
                        {isOnline ? (
                          <>
                            <WifiOff className="h-3 w-3 text-rose-400" /> Disconnect
                          </>
                        ) : (
                          <>
                            <Wifi className="h-3 w-3 text-emerald-400" /> Reconnect
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* REST API Test Console & ESP32 JSON Spec */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Send className="h-4 w-4 text-cyan-400" />
            Live REST Ingestion Tester (<code className="text-cyan-300">POST /api/readings</code>)
          </h3>
          <form onSubmit={handleSendReading} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400">Monitoring Point</label>
                <select
                  value={payloadForm.mp_id}
                  onChange={(e) => {
                    const mp = e.target.value;
                    const idx = mp.split('-')[1] || '01';
                    setPayloadForm({ ...payloadForm, mp_id: mp, sensor_id: `SEN-${idx}` });
                  }}
                  className="input-dark mt-1"
                >
                  {['MP-01', 'MP-02', 'MP-03', 'MP-04', 'MP-05', 'MP-06', 'MP-07', 'MP-08'].map(
                    (mp) => (
                      <option key={mp} value={mp}>
                        {mp}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Sensor ID</label>
                <input
                  value={payloadForm.sensor_id}
                  onChange={(e) => setPayloadForm({ ...payloadForm, sensor_id: e.target.value })}
                  className="input-dark mt-1 font-mono"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Tag Source</label>
                <select
                  value={payloadForm.source}
                  onChange={(e) => setPayloadForm({ ...payloadForm, source: e.target.value })}
                  className="input-dark mt-1"
                >
                  <option value="simulated">simulated (demo)</option>
                  <option value="hardware">hardware (ESP32)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'ph', label: 'pH', step: '0.01' },
                { key: 'turbidity', label: 'Turbidity (NTU)', step: '0.01' },
                { key: 'tds', label: 'TDS (ppm)', step: '0.1' },
                { key: 'flow_rate', label: 'Flow (L/min)', step: '0.1' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="text-[11px] text-slate-400">{f.label}</label>
                  <input
                    type="number"
                    step={f.step}
                    required
                    value={payloadForm[f.key]}
                    onChange={(e) =>
                      setPayloadForm({ ...payloadForm, [f.key]: e.target.value })
                    }
                    className="input-dark mt-1 font-mono"
                  />
                </div>
              ))}
            </div>
            <button type="submit" className="btn-primary">
              <Send className="h-4 w-4" />
              Send JSON Reading to Backend
            </button>
          </form>

          {apiErr && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {apiErr}
            </div>
          )}
          {apiResp && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs space-y-1">
              <p className="font-semibold text-emerald-200">
                201 Accepted • Stored in {apiResp.storage_mode} • Status: {apiResp.analysis?.status}
              </p>
              <p className="text-slate-300">{apiResp.analysis?.explanation}</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Code2 className="h-4 w-4 text-cyan-400" />
              ESP32 Payload Format
            </h3>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg border border-cyan-400/25 px-2.5 py-1 text-[11px] text-cyan-200 inline-flex items-center gap-1 hover:bg-white/5"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="rounded-xl border border-cyan-400/15 bg-[#040a17] p-3.5 text-xs font-mono text-cyan-200 overflow-x-auto">
            {SAMPLE_ESP32_JSON}
          </pre>
          <p className="text-xs text-slate-400 leading-relaxed">
            Ready-to-flash Arduino sketch is included at{' '}
            <code className="text-cyan-300">iot/esp32_aquavision.ino</code> covering analog pH
            (GPIO 34), turbidity (GPIO 35), TDS (GPIO 32), and YF-S201 Hall-effect flow sensor
            (GPIO 27).
          </p>
        </div>
      </div>
    </div>
  );
}

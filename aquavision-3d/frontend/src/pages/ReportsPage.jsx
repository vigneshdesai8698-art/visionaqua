import React, { useEffect, useState, useCallback } from 'react';
import {
  FileBarChart2,
  Download,
  RefreshCw,
  AlertTriangle,
  FlaskConical,
  Database,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { api } from '../services/api.js';
import { MetricCard } from '../components/MetricCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getReportsSummary();
      setSummary(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleExportJSON = () => {
    if (!summary) return;
    downloadFile(
      `aquavision-report-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(summary, null, 2),
      'application/json'
    );
  };

  const handleExportCSV = async () => {
    try {
      const res = await api.getHistory(null, 400);
      const rows = res.readings || [];
      const header = ['timestamp', 'sensor_id', 'mp_id', 'node_id', 'ph', 'turbidity', 'tds', 'flow_rate', 'source'];
      const lines = [
        header.join(','),
        ...rows.map((r) => header.map((k) => JSON.stringify(r[k] ?? '')).join(',')),
      ];
      downloadFile(
        `aquavision-readings-${new Date().toISOString().slice(0, 10)}.csv`,
        lines.join('\n'),
        'text/csv'
      );
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    }
  };

  const alertChartData = summary
    ? [
        { name: 'Warning', count: summary.warning_alerts, color: '#f59e0b' },
        { name: 'Critical', count: summary.critical_alerts, color: '#f43f5e' },
        { name: 'Simulations', count: summary.total_simulations, color: '#38bdf8' },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Header actions */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileBarChart2 className="h-5 w-5 text-cyan-400" />
            Reports, Event History & Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Generated from persisted sensor readings, anomaly events, and saved hypothetical simulations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadSummary} className="btn-secondary text-xs py-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button type="button" onClick={handleExportCSV} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" />
            Export Readings CSV
          </button>
          <button type="button" onClick={handleExportJSON} disabled={!summary} className="btn-primary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" />
            Export Full JSON Report
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="glass-panel p-8 text-center text-sm text-slate-400">
          Loading analytics report...
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard
              title="Readings Analyzed"
              value={summary.total_readings_analyzed}
              subtitle="Persisted records"
              icon={Activity}
              accent="cyan"
            />
            <MetricCard
              title="Total Alerts"
              value={summary.total_alerts}
              subtitle={`${summary.critical_alerts} critical • ${summary.warning_alerts} warning`}
              icon={AlertTriangle}
              accent={summary.critical_alerts > 0 ? 'rose' : 'amber'}
            />
            <MetricCard
              title="Simulations Run"
              value={summary.total_simulations}
              subtitle="Hypothetical scenarios"
              icon={FlaskConical}
              accent="violet"
            />
            <MetricCard
              title="Storage Backend"
              value={summary.storage?.mode === 'firebase_firestore' ? 'Firestore' : 'Local JSON'}
              subtitle={summary.storage?.label}
              icon={Database}
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Parameter statistics */}
            <div className="lg:col-span-7 glass-panel p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Parameter Statistical Summary</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-cyan-400/15 text-slate-400 uppercase text-[11px]">
                      <th className="py-2 pr-4">Parameter</th>
                      <th className="py-2 pr-4">Mean</th>
                      <th className="py-2 pr-4">Min</th>
                      <th className="py-2 pr-4">Max</th>
                      <th className="py-2">Std Dev</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-400/10 font-mono">
                    {Object.entries(summary.parameter_stats || {}).map(([key, st]) => (
                      <tr key={key}>
                        <td className="py-2.5 pr-4 font-sans font-semibold text-cyan-300 uppercase">
                          {key.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 pr-4">{st.mean}</td>
                        <td className="py-2.5 pr-4 text-slate-300">{st.min}</td>
                        <td className="py-2.5 pr-4 text-white">{st.max}</td>
                        <td className="py-2.5 text-slate-400">{st.std}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Event distribution chart */}
            <div className="lg:col-span-5 glass-panel p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Event & Simulation Breakdown</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={alertChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="name" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#071226',
                        border: '1px solid rgba(56,211,255,0.35)',
                        borderRadius: '10px',
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {alertChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Saved simulations table */}
          <div className="glass-panel p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Saved Simulation Summaries</h3>
            {(summary.recent_simulations || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                No simulations saved yet. Run a scenario in the Simulation Centre to log results here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-cyan-400/15 text-slate-400 uppercase text-[11px]">
                      <th className="py-2 pr-4">ID</th>
                      <th className="py-2 pr-4">Event</th>
                      <th className="py-2 pr-4">Source</th>
                      <th className="py-2 pr-4">Outlets (Base → Iso)</th>
                      <th className="py-2 pr-4">Reduction</th>
                      <th className="py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-400/10">
                    {summary.recent_simulations.map((sim) => (
                      <tr key={sim.id}>
                        <td className="py-2.5 pr-4 font-mono text-cyan-300">{sim.id}</td>
                        <td className="py-2.5 pr-4 text-slate-200">{sim.event_name}</td>
                        <td className="py-2.5 pr-4 text-slate-300">{sim.source_node_name}</td>
                        <td className="py-2.5 pr-4 font-mono">
                          {sim.baseline_outlets_affected} →{' '}
                          {sim.comparison ? sim.comparison.isolated_outlets_affected : '—'}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-emerald-300">
                          {sim.comparison ? `${sim.comparison.impact_reduction_pct}%` : '—'}
                        </td>
                        <td className="py-2.5 font-mono text-slate-400 whitespace-nowrap">
                          {sim.created_at ? new Date(sim.created_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Historical alerts log */}
          <div className="glass-panel p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Historical Alert Log</h3>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cyan-400/15 text-slate-400 uppercase text-[11px]">
                    <th className="py-2 pr-4">MP</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 pr-4">Explanation</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-400/10">
                  {(summary.recent_alerts || []).map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                        {a.mp_id}
                      </td>
                      <td className="py-2.5 pr-4">
                        <StatusBadge status={a.status} size="xs" />
                      </td>
                      <td className="py-2.5 pr-4 text-slate-400 whitespace-nowrap">{a.source}</td>
                      <td className="py-2.5 pr-4 text-slate-300 max-w-md">{a.message}</td>
                      <td className="py-2.5 font-mono text-slate-400 whitespace-nowrap">
                        {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 text-center pb-2">
            {summary.disclaimer}
          </p>
        </>
      ) : null}
    </div>
  );
}

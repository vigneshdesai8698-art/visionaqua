import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  BrainCircuit,
  Cpu,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import { MetricCard } from '../components/MetricCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { DataSourceBanner } from '../components/DataSourceBanner.jsx';
import { DigitalTwinCanvas } from '../components/three/DigitalTwinCanvas.jsx';

export function OverviewPage({
  topology,
  sensors = [],
  alerts = [],
  health,
  dataMode,
  onNavigate,
  onStartHackathonDemo,
}) {
  const onlineCount = sensors.filter((s) => s.connection_status === 'online').length;
  const warningCount = sensors.filter((s) => s.water_status === 'warning').length;
  const criticalCount = sensors.filter((s) => s.water_status === 'critical').length;
  const normalCount = sensors.filter((s) => s.water_status === 'normal').length;
  const aiModel = health?.ai_model;

  return (
    <div className="space-y-6">
      <DataSourceBanner
        dataMode={dataMode}
        storageLabel={health?.storage?.label}
      />

      {/* Hero section */}
      <section className="glass-panel relative overflow-hidden p-6 lg:p-8 border-cyan-400/25">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-60 w-60 rounded-full bg-sky-600/15 blur-3xl" />

        <div className="relative grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200">
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse-slow" />
              AI • IoT • 3D Digital Twin Platform
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              AQUAVISION <span className="text-cyan-400">3D</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              An intelligent building-scale water distribution digital twin combining live
              ESP32 sensor telemetry, scikit-learn anomaly detection, interactive transparent
              3D pipelines, and graph-based contamination scenario simulation.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('twin')}
                className="btn-primary"
              >
                <Box className="h-4 w-4" />
                Explore 3D Digital Twin
              </button>
              <button
                type="button"
                onClick={onStartHackathonDemo}
                className="btn-secondary border-amber-400/40 text-amber-200 hover:border-amber-300"
              >
                <FlaskConical className="h-4 w-4" />
                Launch Live Demo Scenario
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-3 max-w-md text-xs">
              <div className="rounded-xl bg-[#061224]/70 border border-cyan-400/15 p-2.5">
                <p className="text-slate-400">Nodes</p>
                <p className="text-lg font-bold font-mono text-white">
                  {topology?.nodes?.length || 22}
                </p>
              </div>
              <div className="rounded-xl bg-[#061224]/70 border border-cyan-400/15 p-2.5">
                <p className="text-slate-400">Pipelines</p>
                <p className="text-lg font-bold font-mono text-cyan-300">
                  {topology?.edges?.length || 22}
                </p>
              </div>
              <div className="rounded-xl bg-[#061224]/70 border border-cyan-400/15 p-2.5">
                <p className="text-slate-400">Sensors</p>
                <p className="text-lg font-bold font-mono text-emerald-300">
                  {sensors.length || 8}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive 3D Preview right on the landing page */}
          <div className="xl:col-span-6 h-72 sm:h-80 lg:h-[340px] relative rounded-2xl border border-cyan-400/25 overflow-hidden shadow-glow">
            <DigitalTwinCanvas
              topology={topology}
              sensors={sensors}
              cutaway={true}
              showLabels={false}
              cameraPreset="overview"
            />
            <button
              type="button"
              onClick={() => onNavigate('twin')}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-[#061224]/90 px-3 py-1.5 text-xs font-medium text-cyan-200 backdrop-blur-md hover:bg-cyan-500/20"
            >
              Open Full 3D Workspace <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Connected Sensors"
          value={onlineCount}
          unit={`/ ${sensors.length || 8}`}
          subtitle="Active monitoring points"
          icon={Cpu}
          accent="cyan"
          statusBadge={<StatusBadge status={onlineCount === sensors.length ? 'online' : 'warning'} size="xs" />}
          onClick={() => onNavigate('sensors')}
        />
        <MetricCard
          title="Normal Monitoring"
          value={normalCount}
          unit="points"
          subtitle="Within screening bounds"
          icon={ShieldCheck}
          accent="emerald"
          statusBadge={<StatusBadge status="normal" size="xs" />}
          onClick={() => onNavigate('monitoring')}
        />
        <MetricCard
          title="Active Anomalies"
          value={warningCount + criticalCount}
          unit={criticalCount > 0 ? `(${criticalCount} crit)` : 'warn'}
          subtitle="Unusual sensor patterns"
          icon={AlertTriangle}
          accent={criticalCount > 0 ? 'rose' : warningCount > 0 ? 'amber' : 'emerald'}
          statusBadge={
            <StatusBadge
              status={criticalCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'normal'}
              size="xs"
            />
          }
          onClick={() => onNavigate('ai')}
        />
        <MetricCard
          title="AI Model F1 Score"
          value={aiModel?.f1_on_sample != null ? aiModel.f1_on_sample.toFixed(2) : '—'}
          unit="sample"
          subtitle={`${aiModel?.training_samples || 960} rows • IsolationForest`}
          icon={BrainCircuit}
          accent="violet"
          onClick={() => onNavigate('ai')}
        />
      </div>

      {/* Bottom 2-column grid: Recent Alerts + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              Recent Screening Alerts
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
            >
              View AI Analysis <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {alerts.length === 0 ? (
            <div className="rounded-xl bg-[#071226]/70 border border-cyan-400/10 p-6 text-center text-sm text-slate-400">
              All monitoring points are currently reporting nominal screening patterns.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {alerts.slice(0, 5).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl border border-cyan-400/15 bg-[#071226]/75 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        {alert.mp_id}
                      </span>
                      <StatusBadge status={alert.status} size="xs" />
                      <span className="text-[10px] uppercase tracking-wider text-slate-500">
                        {alert.source === 'hardware' ? 'Hardware' : 'Simulated'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-2">{alert.message}</p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    {alert.created_at ? new Date(alert.created_at).toLocaleTimeString() : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Quick Module Access</h3>
          <div className="space-y-2.5">
            {[
              {
                id: 'twin',
                title: '3D Digital Twin',
                desc: 'Inspect cutaway building, transparent pipes, pumps & overhead tanks.',
                icon: Box,
              },
              {
                id: 'simulation',
                title: 'Simulation Centre',
                desc: 'Inject hypothetical events, animate plumes, compare valve isolations.',
                icon: FlaskConical,
              },
              {
                id: 'monitoring',
                title: 'Live Monitoring',
                desc: 'Track pH, turbidity, TDS, flow rate, thresholds & historical charts.',
                icon: Activity,
              },
              {
                id: 'sensors',
                title: 'ESP32 Sensor Management',
                desc: 'Monitor connections, simulate offline alerts & test REST ingestion.',
                icon: Cpu,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onNavigate(card.id)}
                  className="glass-card-hover w-full p-3 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-cyan-500/15 border border-cyan-400/25 p-2 text-cyan-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{card.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{card.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-500 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

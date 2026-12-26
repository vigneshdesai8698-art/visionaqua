import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ShieldAlert,
  FlaskConical,
  Info,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { api } from '../services/api.js';
import { DigitalTwinCanvas } from '../components/three/DigitalTwinCanvas.jsx';
import { InspectionDrawer } from '../components/three/InspectionDrawer.jsx';

export function SimulationPage({
  topology,
  sensors = [],
  eventProfiles = [],
  initialSourceMp = 'MP-02',
  initialIsolationNode = 'NODE_ROOF_HDR',
  autoRunToken = 0,
  onSimulationSaved,
}) {
  const [sourceMp, setSourceMp] = useState(initialSourceMp || 'MP-02');
  const [eventId, setEventId] = useState('turbidity_spike');
  const [isolationNode, setIsolationNode] = useState(initialIsolationNode || 'NODE_ROOF_HDR');
  const [speed, setSpeed] = useState(1.5);
  const [viewScenario, setViewScenario] = useState('baseline'); // baseline | intervention
  const [cutaway, setCutaway] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);

  const [simResult, setSimResult] = useState(null);
  const [simTime, setSimTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);

  // Sync incoming quick-jump props from Digital Twin / AI / Demo Mode
  useEffect(() => {
    if (initialSourceMp) setSourceMp(initialSourceMp);
  }, [initialSourceMp]);

  useEffect(() => {
    if (initialIsolationNode !== undefined && initialIsolationNode !== null) {
      setIsolationNode(initialIsolationNode);
    }
  }, [initialIsolationNode]);

  const isolatableNodes = useMemo(() => {
    if (!topology?.nodes) return [];
    return topology.nodes.filter((n) => n.isolatable);
  }, [topology]);

  const monitoringNodes = useMemo(() => {
    if (!topology?.nodes) return [];
    return topology.nodes.filter((n) => Boolean(n.mp_id));
  }, [topology]);

  const activeData = useMemo(() => {
    if (!simResult) return null;
    if (viewScenario === 'intervention' && simResult.intervention) {
      return simResult.intervention;
    }
    return simResult.baseline;
  }, [simResult, viewScenario]);

  const totalDuration = activeData?.total_duration_s || 40;

  const runSim = async (srcOverride, evtOverride, isoOverride, viewMode = 'baseline') => {
    setLoading(true);
    setError('');
    try {
      const res = await api.runSimulation({
        source_mp_id: srcOverride ?? sourceMp,
        event_id: evtOverride ?? eventId,
        isolation_node_id: (isoOverride ?? isolationNode) || null,
        speed_multiplier: speed,
      });
      setSimResult(res);
      setSimTime(0);
      setViewScenario(res.intervention && viewMode === 'intervention' ? 'intervention' : 'baseline');
      setIsPlaying(true);
      if (onSimulationSaved) onSimulationSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-run when triggered from Hackathon Demo Mode or "Simulate here" jump
  useEffect(() => {
    if (autoRunToken > 0) {
      runSim(initialSourceMp || 'MP-02', 'chemical_shift', initialIsolationNode || 'NODE_ROOF_HDR', 'baseline');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunToken]);

  // Smooth requestAnimationFrame clock for deterministic graph-based plume progression
  useEffect(() => {
    if (!isPlaying || !activeData) {
      lastFrameRef.current = null;
      return;
    }
    const tick = (now) => {
      if (lastFrameRef.current == null) {
        lastFrameRef.current = now;
      }
      const deltaSec = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;

      setSimTime((prev) => {
        const next = prev + deltaSec * 4.5;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, activeData, totalDuration]);

  const handleReset = () => {
    setIsPlaying(false);
    setSimTime(0);
  };

  const progressPct = Math.min(100, (simTime / Math.max(1, totalDuration)) * 100);
  const reachedNow = useMemo(() => {
    if (!activeData?.node_arrivals) return [];
    return activeData.node_arrivals.filter((n) => simTime >= n.arrival_time_s);
  }, [activeData, simTime]);

  const comparisonChartData = useMemo(() => {
    if (!simResult?.comparison) return [];
    const c = simResult.comparison;
    return [
      {
        metric: 'Outlets',
        Baseline: c.baseline_outlets_affected,
        Isolated: c.isolated_outlets_affected,
      },
      {
        metric: 'Pipes',
        Baseline: c.baseline_pipes,
        Isolated: c.isolated_pipes,
      },
    ];
  }, [simResult]);

  const occupantsChartData = useMemo(() => {
    if (!simResult?.comparison) return [];
    const c = simResult.comparison;
    return [
      {
        metric: 'Est. Occupants',
        Baseline: c.baseline_occupants,
        Isolated: c.isolated_occupants,
      },
    ];
  }, [simResult]);

  const protectedOutletIds =
    viewScenario === 'intervention' && simResult?.comparison
      ? simResult.comparison.outlets_protected_ids || []
      : [];

  return (
    <div className="space-y-4">
      {/* Honest modeling disclaimer */}
      <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100 flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
        <span>
          <strong>Hypothetical Graph-Based Simulation:</strong> Propagation uses directed
          pipeline connectivity, lengths, nominal velocities, and tank residence assumptions
          (Dijkstra travel-time model). Results are <strong>estimated scenarios</strong>, not
          verified real-world predictions.
        </span>
      </div>

      {/* Controls Bar */}
      <div className="glass-panel p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
        <div className="xl:col-span-3">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Source Monitoring Point
          </label>
          <select
            value={sourceMp}
            onChange={(e) => setSourceMp(e.target.value)}
            className="input-dark mt-1"
          >
            {monitoringNodes.map((n) => (
              <option key={n.mp_id} value={n.mp_id}>
                {n.mp_id} — {n.name}
              </option>
            ))}
          </select>
        </div>

        <div className="xl:col-span-3">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Hypothetical Abnormal Event
          </label>
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="input-dark mt-1"
          >
            {(eventProfiles.length > 0
              ? eventProfiles
              : [
                  { id: 'turbidity_spike', name: 'Elevated Turbidity / Sediment Surge' },
                  { id: 'chemical_shift', name: 'Abnormal pH / Chemical Shift' },
                  { id: 'dissolved_solids_surge', name: 'High TDS / Salinity Intrusion' },
                  { id: 'pressure_backflow', name: 'Low Flow / Possible Backflow Event' },
                ]
            ).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="xl:col-span-3">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Hypothetical Isolation Point
          </label>
          <select
            value={isolationNode}
            onChange={(e) => setIsolationNode(e.target.value)}
            className="input-dark mt-1"
          >
            <option value="">None (Unmitigated Baseline Only)</option>
            {isolatableNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} ({n.floor})
              </option>
            ))}
          </select>
        </div>

        <div className="xl:col-span-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Speed
          </label>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="input-dark mt-1 font-mono"
          >
            <option value={0.8}>0.8×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2.5}>2.5×</option>
          </select>
        </div>

        <div className="xl:col-span-2">
          <button
            type="button"
            onClick={() => runSim()}
            disabled={loading}
            className="btn-primary w-full py-2.5"
          >
            <FlaskConical className="h-4 w-4" />
            {loading ? 'Running...' : 'Run Simulation'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Main 3D Simulation Stage + Side Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 flex flex-col gap-3">
          {/* Scenario switcher + Cutaway */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewScenario('baseline')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                  viewScenario === 'baseline'
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-cyan-400/20 bg-[#071226]/70 text-slate-300'
                }`}
              >
                Baseline (No Isolation)
              </button>
              <button
                type="button"
                disabled={!simResult?.intervention}
                onClick={() => setViewScenario('intervention')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition disabled:opacity-40 ${
                  viewScenario === 'intervention'
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-cyan-400/20 bg-[#071226]/70 text-slate-300'
                }`}
              >
                With Isolation ({simResult?.comparison?.isolation_node_id ? 'Active' : 'Select Valve'})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCutaway((c) => !c)}
              className="rounded-xl border border-cyan-400/25 bg-[#071226]/70 px-3 py-1.5 text-xs text-cyan-200 inline-flex items-center gap-1.5"
            >
              {cutaway ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {cutaway ? 'Cutaway' : 'Exterior'}
            </button>
          </div>

          {/* 3D Canvas */}
          <div className="relative h-[430px] sm:h-[480px] rounded-2xl border border-cyan-400/25 overflow-hidden shadow-glow">
            <DigitalTwinCanvas
              topology={topology}
              sensors={sensors}
              selectedItem={selectedItem}
              onSelect={setSelectedItem}
              cutaway={cutaway}
              showLabels={true}
              cameraPreset="overview"
              activeSimulation={activeData}
              simTime={simTime}
              isSimActive={Boolean(activeData)}
              protectedOutletIds={protectedOutletIds}
            />

            {/* Status overlay pill */}
            <div className="pointer-events-none absolute top-3 left-3 rounded-xl border border-cyan-400/25 bg-[#061224]/85 px-3 py-2 backdrop-blur-md text-xs space-y-0.5">
              <p className="font-semibold text-white">
                {activeData
                  ? `${viewScenario === 'intervention' ? 'Isolated Scenario' : 'Baseline Scenario'} • ${activeData.event_profile.name}`
                  : 'Click "Run Simulation" to animate plume movement'}
              </p>
              {activeData && (
                <p className="text-[11px] font-mono text-cyan-300">
                  t = {simTime.toFixed(1)}s / {totalDuration.toFixed(1)}s •{' '}
                  {reachedNow.length} / {activeData.node_arrivals.length} reachable nodes reached
                </p>
              )}
            </div>

            {selectedItem && (
              <div className="absolute top-3 right-3 z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto">
                <InspectionDrawer
                  selectedItem={selectedItem}
                  onClose={() => setSelectedItem(null)}
                  sensors={sensors}
                  onSimulateFromNode={(mp) => {
                    setSourceMp(mp);
                    setSelectedItem(null);
                  }}
                  onIsolateNode={(nid) => {
                    setIsolationNode(nid);
                    setSelectedItem(null);
                  }}
                />
              </div>
            )}
          </div>

          {/* Playback & Timeline Scrubber */}
          <div className="glass-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!activeData}
                  onClick={() => {
                    if (simTime >= totalDuration) setSimTime(0);
                    setIsPlaying((p) => !p);
                  }}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? 'Pause' : simTime >= totalDuration ? 'Replay' : 'Play / Resume'}
                </button>
                <button
                  type="button"
                  disabled={!activeData}
                  onClick={handleReset}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                <Clock className="h-3.5 w-3.5 text-cyan-400" />
                {simTime.toFixed(1)}s / {totalDuration.toFixed(1)}s ({progressPct.toFixed(0)}%)
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.1}
              value={simTime}
              disabled={!activeData}
              onChange={(e) => {
                setIsPlaying(false);
                setSimTime(Number(e.target.value));
              }}
              className="w-full accent-cyan-400 cursor-pointer disabled:opacity-40"
              aria-label="Simulation timeline scrubber"
            />
          </div>
        </div>

        {/* Right panel: Event Progression Timeline & Affected Summary */}
        <div className="xl:col-span-4 space-y-4">
          <div className="glass-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Event Progression Timeline</h3>
            {!activeData ? (
              <div className="rounded-xl border border-cyan-400/10 bg-[#071226]/70 p-6 text-center text-xs text-slate-400">
                Configure a monitoring point and abnormal event, then click <strong>Run Simulation</strong> to see exact graph arrival times.
              </div>
            ) : (
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                {activeData.timeline.map((ev, idx) => {
                  const passed = simTime >= ev.time_s;
                  return (
                    <button
                      key={`${ev.node_id}-${idx}`}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setSimTime(ev.time_s);
                      }}
                      className={`w-full text-left rounded-xl border p-2.5 text-xs transition ${
                        ev.type === 'isolation'
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
                          : passed
                            ? 'border-amber-400/40 bg-amber-500/10 text-slate-100'
                            : 'border-cyan-400/10 bg-[#071226]/70 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span>t = {ev.time_s.toFixed(1)}s</span>
                        <span>
                          {ev.type === 'isolation'
                            ? 'ISOLATED'
                            : `est. ${ev.intensity_pct}% rel.`}
                        </span>
                      </div>
                      <p className="mt-1 font-medium">{ev.title}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeData && (
            <div className="glass-panel p-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-white">Scenario Impact Summary</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/10 p-2.5">
                  <p className="text-slate-400">Outlets Reached</p>
                  <p className="font-mono text-lg font-bold text-amber-300">
                    {activeData.summary.affected_outlets.length} / {activeData.summary.total_outlets}
                  </p>
                </div>
                <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/10 p-2.5">
                  <p className="text-slate-400">Est. Occupants</p>
                  <p className="font-mono text-lg font-bold text-rose-300">
                    {activeData.summary.estimated_occupants_exposed}
                  </p>
                </div>
                <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/10 p-2.5">
                  <p className="text-slate-400">Tanks Reached</p>
                  <p className="font-mono text-lg font-bold text-white">
                    {activeData.summary.affected_tanks.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/10 p-2.5">
                  <p className="text-slate-400">Pipes Traversed</p>
                  <p className="font-mono text-lg font-bold text-cyan-300">
                    {activeData.summary.affected_pipe_count}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Intervention Comparison Section */}
      {simResult?.comparison && (
        <div className="glass-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-emerald-400" />
                Intervention Scenario Comparison: {simResult.comparison.isolation_node_name}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Comparing unmitigated baseline propagation vs. hypothetical valve/pump isolation.
              </p>
            </div>
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-sm font-mono font-bold text-emerald-300">
              {simResult.comparison.impact_reduction_pct}% Outlet Reduction
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-4 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="metric" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#071226',
                      border: '1px solid rgba(56,211,255,0.35)',
                      borderRadius: '10px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Isolated" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-3 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={occupantsChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="metric" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#071226',
                      border: '1px solid rgba(56,211,255,0.35)',
                      borderRadius: '10px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Isolated" fill="#34d399" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-5 space-y-3 text-xs">
              {simResult.comparison.outlets_protected_count > 0 ? (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 space-y-1.5">
                  <p className="font-semibold text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    {simResult.comparison.outlets_protected_count} outlet(s) &{' '}
                    {simResult.comparison.occupants_protected} est. occupants shielded
                  </p>
                  <p className="text-slate-300">
                    {simResult.comparison.outlets_protected.join(' • ')}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 flex items-start gap-2 text-amber-100">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                  <p>
                    <strong>Bypass Path Detected:</strong> Isolating{' '}
                    {simResult.comparison.isolation_node_name} alone did not reduce downstream
                    outlets reached because an alternate connected path (such as the opposite
                    vertical riser) still feeds the header. Try isolating{' '}
                    <strong>Roof Downcomer Valve (V-RD)</strong> or{' '}
                    <strong>Booster Pump (P-101)</strong>.
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setViewScenario('intervention');
                  setSimTime(0);
                  setIsPlaying(true);
                }}
                className="btn-secondary text-xs w-full"
              >
                Animate Isolated Scenario in 3D
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

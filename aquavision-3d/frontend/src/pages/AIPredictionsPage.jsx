import React, { useEffect, useState, useCallback } from 'react';
import {
  BrainCircuit,
  RefreshCw,
  FlaskConical,
  SearchCheck,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function AIPredictionsPage({ onSimulateFromNode }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [customInput, setCustomInput] = useState({
    sensor_id: 'SEN-02',
    mp_id: 'MP-02',
    ph: '5.8',
    turbidity: '6.2',
    tds: '590',
    flow_rate: '88',
  });
  const [customResult, setCustomResult] = useState(null);
  const [error, setError] = useState('');

  const loadAnalyses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAIAnalyses();
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalyses();
  }, [loadAnalyses]);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      await api.retrainAI();
      await loadAnalyses();
    } catch (err) {
      setError(err.message);
    } finally {
      setRetraining(false);
    }
  };

  const handleAnalyzeCustom = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.analyzeCustomReading({
        ...customInput,
        ph: Number(customInput.ph),
        turbidity: Number(customInput.turbidity),
        tds: Number(customInput.tds),
        flow_rate: Number(customInput.flow_rate),
        source: 'simulated',
      });
      setCustomResult(res.analysis);
    } catch (err) {
      setError(err.message);
    }
  };

  const model = data?.model;
  const analyses = data?.analyses || [];

  return (
    <div className="space-y-5">
      {/* Honest disclaimer banner */}
      <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-4 py-3 text-xs text-violet-100 flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-violet-300 mt-0.5" />
        <p>
          <strong>Anomaly Detection ≠ Confirmed Contamination:</strong> Results are generated
          by a real scikit-learn <code className="text-cyan-300">IsolationForest</code> model
          combined with configurable screening thresholds and temporal drift checks. Unusual
          patterns warrant physical inspection and laboratory verification.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Model summary card */}
      <div className="glass-panel p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              {model?.algorithm || 'IsolationForest (scikit-learn)'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            {model?.evaluation_note ||
              'Evaluated on the bundled labeled demonstration dataset (water_quality_sample.csv).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/15 px-3 py-2 text-center">
            <p className="text-[10px] uppercase text-slate-400">Samples</p>
            <p className="font-mono text-sm font-bold text-white">{model?.training_samples ?? '—'}</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/15 px-3 py-2 text-center">
            <p className="text-[10px] uppercase text-slate-400">Precision</p>
            <p className="font-mono text-sm font-bold text-cyan-300">{model?.precision_on_sample ?? '—'}</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/15 px-3 py-2 text-center">
            <p className="text-[10px] uppercase text-slate-400">Recall</p>
            <p className="font-mono text-sm font-bold text-emerald-300">{model?.recall_on_sample ?? '—'}</p>
          </div>
          <div className="rounded-xl bg-[#071226]/80 border border-cyan-400/15 px-3 py-2 text-center">
            <p className="text-[10px] uppercase text-slate-400">F1</p>
            <p className="font-mono text-sm font-bold text-violet-300">{model?.f1_on_sample ?? '—'}</p>
          </div>
          <button type="button" onClick={handleRetrain} disabled={retraining} className="btn-secondary text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${retraining ? 'animate-spin' : ''}`} />
            Retrain
          </button>
        </div>
      </div>

      {/* Main grid: Live ranked analyses + Interactive What-If tester */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Monitoring Point Risk & Anomaly Explanations
            </h3>
            <span className="text-xs text-slate-400">{analyses.length} points scored</span>
          </div>

          {loading ? (
            <div className="glass-card p-8 text-center text-sm text-slate-400">
              Running anomaly detection scoring...
            </div>
          ) : (
            analyses.map((a) => (
              <div key={a.mp_id} className="glass-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-cyan-300">
                        {a.mp_id}
                      </span>
                      <span className="text-xs text-slate-400">({a.sensor_id})</span>
                      <StatusBadge status={a.status} size="xs" />
                      <span className="rounded-md border border-cyan-400/20 bg-[#071226] px-2 py-0.5 text-[10px] text-slate-300">
                        Severity: {a.severity}
                      </span>
                      {a.ml_flagged && (
                        <span className="rounded-md border border-violet-400/35 bg-violet-500/20 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                          IsolationForest Flag
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">{a.explanation}</p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Anomaly Index
                    </p>
                    <p className="font-mono text-lg font-bold text-white">{a.anomaly_score}/100</p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      a.status === 'critical'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                        : a.status === 'warning'
                          ? 'bg-gradient-to-r from-sky-500 to-amber-400'
                          : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, a.anomaly_score))}%` }}
                  />
                </div>

                {/* Downstream impact + actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <div className="flex flex-wrap items-center gap-3 text-slate-400">
                    <span>
                      Downstream outlets:{' '}
                      <strong className="text-slate-200">
                        {a.downstream_impact?.affected_outlets?.length ?? 0}
                      </strong>
                    </span>
                    <span>
                      Tanks:{' '}
                      <strong className="text-slate-200">
                        {a.downstream_impact?.affected_tanks?.length ?? 0}
                      </strong>
                    </span>
                    <span>
                      Est. occupants:{' '}
                      <strong className="text-slate-200">
                        {a.downstream_impact?.estimated_occupants ?? 0}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSimulateFromNode(a.mp_id)}
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Simulate Downstream Impact
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Custom AI Test Form */}
        <div className="xl:col-span-4">
          <div className="glass-panel p-5 space-y-4 sticky top-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <SearchCheck className="h-4 w-4 text-cyan-400" />
              Test Custom Reading (Live ML Score)
            </h3>
            <p className="text-xs text-slate-400">
              Submit hypothetical sensor values directly to the trained IsolationForest model to inspect its real-time classification and explanation.
            </p>
            <form onSubmit={handleAnalyzeCustom} className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400">Monitoring Point</label>
                <select
                  value={customInput.mp_id}
                  onChange={(e) => {
                    const mp = e.target.value;
                    const idx = mp.split('-')[1] || '01';
                    setCustomInput({ ...customInput, mp_id: mp, sensor_id: `SEN-${idx}` });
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
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { key: 'ph', label: 'pH', step: '0.1' },
                  { key: 'turbidity', label: 'Turbidity (NTU)', step: '0.1' },
                  { key: 'tds', label: 'TDS (ppm)', step: '1' },
                  { key: 'flow_rate', label: 'Flow (L/min)', step: '1' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="text-[11px] text-slate-400">{f.label}</label>
                    <input
                      type="number"
                      step={f.step}
                      required
                      value={customInput[f.key]}
                      onChange={(e) =>
                        setCustomInput({ ...customInput, [f.key]: e.target.value })
                      }
                      className="input-dark mt-1 font-mono"
                    />
                  </div>
                ))}
              </div>
              <button type="submit" className="btn-primary w-full">
                Analyze with IsolationForest
              </button>
            </form>

            {customResult && (
              <div className="rounded-xl border border-cyan-400/25 bg-[#071226]/90 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Model Result</span>
                  <StatusBadge status={customResult.status} size="xs" />
                </div>
                <p className="text-xs font-mono text-cyan-300">
                  Score: {customResult.anomaly_score}/100 • Decision:{' '}
                  {customResult.decision_score}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {customResult.explanation}
                </p>
                {customResult.recommended_actions?.length > 0 && (
                  <ul className="space-y-1 pt-1 text-[11px] text-slate-400 list-disc pl-4">
                    {customResult.recommended_actions.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-[11px] text-amber-200/90 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                pH, turbidity, and TDS screening cannot detect many pathogens or trace toxins.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

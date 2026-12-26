import React from 'react';
import { FlaskConical, Info, Radio } from 'lucide-react';

export function DataSourceBanner({ dataMode = 'simulated', storageLabel, compact = false }) {
  const isHardware = dataMode === 'mixed' || dataMode === 'hardware';

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
        isHardware
          ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
          : 'border-sky-400/25 bg-sky-500/10 text-sky-100'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2">
        {isHardware ? (
          <Radio className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5 sm:mt-0" />
        ) : (
          <FlaskConical className="h-4 w-4 shrink-0 text-cyan-300 mt-0.5 sm:mt-0" />
        )}
        <div>
          <span className="font-semibold">
            {isHardware
              ? 'Mixed Live Hardware + Simulated Mode'
              : 'Simulated Demonstration Mode (No Physical ESP32 Connected)'}
          </span>
          {!compact && (
            <span className="text-slate-300">
              {' '}
              — {storageLabel ? `Storage: ${storageLabel}. ` : ''}
              pH, turbidity, TDS, and flow rate detect unusual patterns but cannot alone confirm drinking-water safety.
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-slate-300 shrink-0">
        <Info className="h-3.5 w-3.5 text-cyan-400" />
        <span>Anomaly ≠ Confirmed Contamination</span>
      </div>
    </div>
  );
}

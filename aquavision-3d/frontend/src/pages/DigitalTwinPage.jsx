import React, { useState } from 'react';
import { Camera, Eye, EyeOff, RotateCcw, Tag, MousePointerClick } from 'lucide-react';
import { DigitalTwinCanvas, CAMERA_PRESETS } from '../components/three/DigitalTwinCanvas.jsx';
import { InspectionDrawer } from '../components/three/InspectionDrawer.jsx';

export function DigitalTwinPage({
  topology,
  sensors = [],
  onSimulateFromNode,
  onIsolateNode,
}) {
  const [cutaway, setCutaway] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [cameraPreset, setCameraPreset] = useState('overview');
  const [cameraResetToken, setCameraResetToken] = useState(0);
  const [selectedItem, setSelectedItem] = useState(null);

  const handlePreset = (key) => {
    setCameraPreset(key);
    setCameraResetToken((n) => n + 1);
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-7.5rem)] min-h-[580px]">
      {/* Top 3D toolbar */}
      <div className="glass-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            <Camera className="h-3.5 w-3.5 text-cyan-400" /> View:
          </span>
          {Object.entries(CAMERA_PRESETS).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePreset(key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition border ${
                cameraPreset === key
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-cyan-400/15 bg-[#071226]/70 text-slate-300 hover:border-cyan-400/35 hover:text-white'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCutaway((c) => !c)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1.5 border transition ${
              cutaway
                ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-600 bg-[#071226]/80 text-slate-300'
            }`}
          >
            {cutaway ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {cutaway ? 'Cutaway On' : 'Exterior On'}
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((l) => !l)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1.5 border transition ${
              showLabels
                ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-600 bg-[#071226]/80 text-slate-300'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Labels
          </button>
          <button
            type="button"
            onClick={() => handlePreset('overview')}
            className="rounded-lg border border-cyan-400/20 bg-[#071226]/80 px-2.5 py-1 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Main 3D Viewport */}
      <div className="relative flex-1 min-h-[420px] rounded-2xl border border-cyan-400/25 overflow-hidden shadow-glow">
        <DigitalTwinCanvas
          topology={topology}
          sensors={sensors}
          selectedItem={selectedItem}
          onSelect={setSelectedItem}
          cutaway={cutaway}
          showLabels={showLabels}
          cameraPreset={cameraPreset}
          cameraResetToken={cameraResetToken}
        />

        {/* Floating hint badge */}
        {!selectedItem && (
          <div className="pointer-events-none absolute top-3 left-3 rounded-xl border border-cyan-400/25 bg-[#061224]/80 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md flex items-center gap-2">
            <MousePointerClick className="h-3.5 w-3.5 text-cyan-400" />
            Drag to rotate • Scroll to zoom • Click any pipe, tank, valve, pump, or marker to inspect
          </div>
        )}

        {/* Component Inspection Drawer */}
        {selectedItem && (
          <div className="absolute top-3 right-3 left-3 sm:left-auto z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto">
            <InspectionDrawer
              selectedItem={selectedItem}
              onClose={() => setSelectedItem(null)}
              sensors={sensors}
              onSimulateFromNode={onSimulateFromNode}
              onIsolateNode={onIsolateNode}
            />
          </div>
        )}

        {/* Floating Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-cyan-400/20 bg-[#061224]/85 px-3 py-2 backdrop-blur-md flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Water Flow
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Normal / Valve
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Warning
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Critical
          </span>
        </div>
      </div>
    </div>
  );
}

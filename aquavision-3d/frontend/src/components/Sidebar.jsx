import React from 'react';
import {
  LayoutDashboard,
  Box,
  Activity,
  BrainCircuit,
  FlaskConical,
  Cpu,
  FileBarChart2,
  Droplets,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, badge: null },
  { id: 'twin', label: '3D Digital Twin', icon: Box, badge: '3D' },
  { id: 'monitoring', label: 'Live Monitoring', icon: Activity, badge: null },
  { id: 'ai', label: 'AI Predictions', icon: BrainCircuit, badge: 'ML' },
  { id: 'simulation', label: 'Simulation Centre', icon: FlaskConical, badge: 'SIM' },
  { id: 'sensors', label: 'Sensor Management', icon: Cpu, badge: null },
  { id: 'reports', label: 'Reports & Analytics', icon: FileBarChart2, badge: null },
];

export function Sidebar({ activePage, onNavigate, isOpen, onClose, alertCount = 0 }) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 flex flex-col border-r border-cyan-400/15 bg-[#050d1e]/95 backdrop-blur-xl transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-cyan-400/10">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-300 text-slate-950 shadow-glow">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-white leading-none">
                AQUAVISION <span className="text-cyan-400">3D</span>
              </p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400 mt-1">
                Water Digital Twin
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/25 to-cyan-400/10 text-cyan-200 border border-cyan-400/35 shadow-glow-sm'
                    : 'text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.id === 'ai' && alertCount > 0 ? (
                  <span className="rounded-full bg-rose-500/25 border border-rose-400/40 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                    {alertCount}
                  </span>
                ) : item.badge ? (
                  <span className="rounded-md bg-cyan-500/15 border border-cyan-400/25 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-cyan-300">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-cyan-400/10">
          <div className="rounded-xl border border-cyan-400/20 bg-gradient-to-br from-sky-500/10 to-cyan-400/5 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              System Status
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Interactive 3D Twin • Flask API • Scikit-learn IsolationForest
            </p>
            <p className="mt-1.5 text-[10px] text-slate-400">
              ESP32 REST endpoint ready at <code className="text-cyan-300">/api/readings</code>
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

import React from 'react';
import { Bell, X, ArrowRight } from 'lucide-react';
import { StatusBadge } from './StatusBadge.jsx';

export function NotificationPanel({ isOpen, onClose, alerts = [], onSelectAlert }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm border-l border-cyan-400/20 bg-[#061024]/95 backdrop-blur-xl shadow-2xl flex flex-col">
      <div className="flex h-16 items-center justify-between px-4 border-b border-cyan-400/15">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-cyan-300" />
          <h2 className="text-sm font-semibold text-white">Alerts & Notifications</h2>
          <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
            {alerts.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close notifications"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {alerts.length === 0 ? (
          <div className="glass-card p-6 text-center text-sm text-slate-400">
            No abnormal reading notifications recorded yet.
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="glass-card p-3 space-y-2 hover:border-cyan-400/35 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-cyan-300">
                  {alert.mp_id} • {alert.sensor_id}
                </span>
                <StatusBadge status={alert.status} size="xs" />
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{alert.message}</p>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {alert.source === 'hardware' ? 'ESP32 Hardware' : 'Simulated Data'} •{' '}
                  {alert.created_at ? new Date(alert.created_at).toLocaleTimeString() : ''}
                </span>
                {onSelectAlert && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAlert(alert);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    Simulate <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-3 border-t border-cyan-400/15 text-[11px] text-slate-400">
        Alerts reflect unusual screening indicators only — physical lab verification is required to confirm contamination.
      </div>
    </div>
  );
}

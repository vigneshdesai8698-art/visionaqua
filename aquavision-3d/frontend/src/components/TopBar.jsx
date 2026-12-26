import React from 'react';
import { Bell, Menu, Play, RefreshCw, Sparkles } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar.jsx';

export function TopBar({
  activePage,
  onOpenSidebar,
  onToggleNotifications,
  alertCount = 0,
  dataMode = 'simulated',
  onRefresh,
  isRefreshing = false,
  onStartHackathonDemo,
  demoLoading = false,
  backendOnline = true,
}) {
  const current = NAV_ITEMS.find((i) => i.id === activePage) || NAV_ITEMS[0];

  return (
    <header className="h-16 shrink-0 border-b border-cyan-400/15 bg-[#050d1e]/80 backdrop-blur-xl px-4 lg:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden rounded-xl border border-cyan-400/20 p-2 text-slate-300 hover:bg-white/5 hover:text-white"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-white truncate">
            {current.label}
          </h1>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                backendOnline ? 'bg-emerald-400 animate-pulse-slow' : 'bg-rose-500'
              }`}
            />
            <span className="truncate">
              {backendOnline ? 'API Connected' : 'API Offline'} •{' '}
              {dataMode === 'mixed' ? 'Mixed Hardware + Sim' : 'Simulated Demo Data'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onStartHackathonDemo}
          disabled={demoLoading || !backendOnline}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
          title="Injects a hypothetical abnormal event at MP-02 and launches the 3D simulation"
        >
          {demoLoading ? (
            <Sparkles className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          Hackathon Demo Mode
        </button>

        <button
          type="button"
          onClick={onRefresh}
          className="rounded-xl border border-cyan-400/20 bg-[#0f2347]/70 p-2 text-cyan-200 transition hover:border-cyan-400/50 hover:bg-[#163261]/80"
          title="Refresh data"
          aria-label="Refresh data"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleNotifications}
          className="relative rounded-xl border border-cyan-400/20 bg-[#0f2347]/70 p-2 text-cyan-200 transition hover:border-cyan-400/50 hover:bg-[#163261]/80"
          title="Alerts & Notifications"
          aria-label="Toggle notifications"
        >
          <Bell className="h-4 w-4" />
          {alertCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

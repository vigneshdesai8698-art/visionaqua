import React from 'react';

export function MetricCard({
  title,
  value,
  unit,
  subtitle,
  icon: Icon,
  accent = 'cyan',
  statusBadge,
  onClick,
}) {
  const accents = {
    cyan: 'from-cyan-500/20 to-sky-500/5 border-cyan-400/20 text-cyan-300',
    emerald: 'from-emerald-500/20 to-emerald-500/5 border-emerald-400/25 text-emerald-300',
    amber: 'from-amber-500/20 to-amber-500/5 border-amber-400/25 text-amber-300',
    rose: 'from-rose-500/20 to-rose-500/5 border-rose-400/25 text-rose-300',
    violet: 'from-violet-500/20 to-violet-500/5 border-violet-400/25 text-violet-300',
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`glass-card p-4 text-left w-full ${
        onClick ? 'hover:border-cyan-400/45 hover:bg-[#11284f]/80 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400 truncate">
            {title}
          </p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-white">{value}</span>
            {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
          </div>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${
              accents[accent] || accents.cyan
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtitle || statusBadge) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-400 truncate">{subtitle}</p>
          {statusBadge}
        </div>
      )}
    </Wrapper>
  );
}

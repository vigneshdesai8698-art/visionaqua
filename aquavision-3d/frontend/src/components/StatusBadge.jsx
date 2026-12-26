import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, WifiOff, ShieldQuestion } from 'lucide-react';

const STATUS_MAP = {
  normal: {
    label: 'Normal',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    icon: CheckCircle2,
  },
  warning: {
    label: 'Warning',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
    icon: AlertTriangle,
  },
  critical: {
    label: 'Critical',
    classes: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
    icon: XCircle,
  },
  online: {
    label: 'Online',
    classes: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    icon: CheckCircle2,
  },
  offline: {
    label: 'Offline',
    classes: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
    icon: WifiOff,
  },
};

export function StatusBadge({ status = 'normal', labelOverride, size = 'sm' }) {
  const cfg = STATUS_MAP[String(status).toLowerCase()] || {
    label: status,
    classes: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
    icon: ShieldQuestion,
  };
  const Icon = cfg.icon;
  const padding = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${padding} ${cfg.classes}`}
    >
      <Icon className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {labelOverride || cfg.label}
    </span>
  );
}

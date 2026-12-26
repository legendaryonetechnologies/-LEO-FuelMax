import React from 'react';

const STYLE_MAP: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  closed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  open: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  recorded: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  draft: 'bg-graphite-100 text-graphite-700 border-graphite-200 dark:bg-graphite-800 dark:text-graphite-300 dark:border-graphite-700',
  inactive: 'bg-graphite-100 text-graphite-600 border-graphite-200 dark:bg-graphite-800 dark:text-graphite-400 dark:border-graphite-700',
  archived: 'bg-graphite-100 text-graphite-500 border-graphite-200 dark:bg-graphite-800 dark:text-graphite-400 dark:border-graphite-700',
  pending_review: 'bg-amberfuel-50 text-amberfuel-700 border-amberfuel-200 dark:bg-amberfuel-950/50 dark:text-amberfuel-300 dark:border-amberfuel-800/60',
  awaiting_review: 'bg-amberfuel-50 text-amberfuel-700 border-amberfuel-200 dark:bg-amberfuel-950/50 dark:text-amberfuel-300 dark:border-amberfuel-800/60',
  partial: 'bg-amberfuel-50 text-amberfuel-700 border-amberfuel-200 dark:bg-amberfuel-950/50 dark:text-amberfuel-300 dark:border-amberfuel-800/60',
  maintenance: 'bg-amberfuel-50 text-amberfuel-800 border-amberfuel-300 dark:bg-amberfuel-950/60 dark:text-amberfuel-300 dark:border-amberfuel-800/70',
  on_hold: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
  anomaly_review: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  reversed: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
};

const LABEL_MAP: Record<string, string> = {
  pending_review: 'Pending Review',
  awaiting_review: 'Awaiting Review',
  anomaly_review: 'Anomaly Review',
  on_hold: 'On Hold',
  fleet_credit: 'Fleet Credit',
  upi: 'UPI',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const style = STYLE_MAP[status] ?? STYLE_MAP.draft;
  const label =
    LABEL_MAP[status] ??
    status
      .split('_')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  );
};

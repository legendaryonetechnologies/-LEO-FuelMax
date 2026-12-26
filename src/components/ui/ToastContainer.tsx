import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useFuelMaxStore } from '../../store/useFuelMaxStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFuelMaxStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          ) : t.type === 'error' ? (
            <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amberfuel-500 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-sky-500 shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="flex items-start gap-2.5 bg-white dark:bg-graphite-800 border border-graphite-200 dark:border-graphite-700 rounded-lg shadow-lg p-3 text-xs text-graphite-800 dark:text-graphite-100"
          >
            {icon}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-graphite-400 hover:text-graphite-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

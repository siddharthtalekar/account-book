import React from 'react';
import { Undo2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 md:bottom-6">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-700/60 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          <span className="flex-1">{toast.text}</span>
          <div className="flex items-center gap-2">
            {toast.undoAction && (
              <button
                type="button"
                onClick={async () => {
                  await toast.undoAction?.();
                  dismissToast(toast.id);
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-teal-500/20 px-2.5 py-1 text-xs font-semibold text-teal-300 hover:bg-teal-500/30"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

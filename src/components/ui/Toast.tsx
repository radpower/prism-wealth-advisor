import { AlertCircle, CheckCircle2, Info, Undo2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+94px)] md:bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col items-center gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 bg-[#1A1A20]/95 text-white text-[13px] font-medium px-4 py-2.5 rounded-full shadow-2xl border border-white/12 backdrop-blur-xl animate-slide-up max-w-full"
          >
            {icon}
            <span className="truncate">{toast.message}</span>
            {toast.count && toast.count > 1 && (
              <span
                key={toast.count}
                className="shrink-0 px-1.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold tabular-nums text-white/90 animate-pop-check"
              >
                ×{toast.count}
              </span>
            )}
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.action?.onClick;
                  dismissToast(toast.id);
                  if (fn) void fn();
                }}
                className="shrink-0 ml-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-sky-300 text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>{toast.action.label}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-white/50 hover:text-white transition-colors ml-0.5 cursor-pointer shrink-0"
              aria-label="Dispensar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

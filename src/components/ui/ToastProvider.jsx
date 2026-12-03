import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, Loader2, Undo2, X } from 'lucide-react';
import { ToastContext } from '../../contexts/ToastContext';
import { useLanguage } from '../../hooks/useLanguage';

const DEFAULT_TOAST_DURATION = 8000;

function ToastItem({ toast, onDismiss }) {
  const { t } = useLanguage();
  const [undoing, setUndoing] = useState(false);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(toast.duration ?? DEFAULT_TOAST_DURATION);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (paused || undoing) return undefined;

    startedAtRef.current = Date.now();
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, Math.max(0, remainingRef.current));

    return () => {
      clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [paused, undoing, toast.id, onDismiss]);

  const handleUndo = async () => {
    if (!toast.onUndo || undoing) return;
    setUndoing(true);
    try {
      await toast.onUndo();
      onDismiss(toast.id);
    } catch {
      setUndoing(false);
    }
  };

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs shadow-lg dark:border-[#2E3442] dark:bg-[#181B22]"
    >
      <div className="flex min-w-0 items-center gap-2">
        {toast.variant === 'info' ? (
          <Info className="h-4 w-4 shrink-0 text-blue-500 dark:text-blue-400" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
        )}
        <span className="truncate font-medium text-neutral-800 dark:text-[#E4E4E7]">
          {toast.message}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {toast.onUndo && (
          <button
            type="button"
            disabled={undoing}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
          >
            {undoing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Undo2 className="h-3 w-3" />
            )}
            <span>{toast.undoLabel || t('common.undo')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label={t('common.close')}
          className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ message, onUndo = null, undoLabel = null, variant = 'success', duration = DEFAULT_TOAST_DURATION }) => {
      if (!message) return null;
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, onUndo, undoLabel, variant, duration }]);
      return id;
    },
    []
  );

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 bottom-18 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5"
        >
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

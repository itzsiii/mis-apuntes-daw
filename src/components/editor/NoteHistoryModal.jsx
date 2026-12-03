import { useEffect, useMemo, useState } from 'react';
import { Clock, History, Loader2, RotateCcw, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { getNoteHistory, MAX_NOTE_SNAPSHOTS } from '../../utils/noteHistory';

export default function NoteHistoryModal({
  isOpen,
  onClose,
  note,
  onRestoreSnapshot,
}) {
  const { t, formatDate } = useLanguage();

  const snapshots = useMemo(
    () => (isOpen && note?.id ? getNoteHistory(note.id) : []),
    [isOpen, note]
  );

  const [selectedId, setSelectedId] = useState(null);
  const [restoring, setRestoring] = useState(false);

  const activeSnapshot =
    snapshots.find((s) => s.id === selectedId) || snapshots[0] || null;

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !restoring) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, restoring, onClose]);

  if (!isOpen || !note) return null;

  const handleRestore = async () => {
    if (!activeSnapshot || restoring) return;
    setRestoring(true);
    try {
      await onRestoreSnapshot?.(activeSnapshot);
      onClose();
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/60 p-4 backdrop-blur-[1px]"
      onClick={() => !restoring && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={t('history.title')}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3.5 dark:border-[#272B36]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {t('history.title')}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('history.subtitle', { max: MAX_NOTE_SNAPSHOTS })}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={restoring}
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido */}
        {snapshots.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-[#111318] dark:text-neutral-500">
              <History className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-neutral-800 dark:text-[#E4E4E7]">
              {t('history.empty')}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              {t('history.emptyHint')}
            </p>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-neutral-200 sm:grid-cols-[240px_1fr] sm:divide-x sm:divide-y-0 dark:divide-[#272B36]">
            {/* Lista de versiones */}
            <div className="overflow-y-auto p-2.5">
              <ul className="space-y-1.5">
                {snapshots.map((snap, idx) => {
                  const isSelected = activeSnapshot?.id === snap.id;
                  return (
                    <li key={snap.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(snap.id)}
                        className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'border-neutral-900 bg-neutral-900 text-white dark:border-[#E4E4E7] dark:bg-[#242936] dark:text-[#E4E4E7]'
                            : 'border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-[#272B36] dark:bg-[#111318] dark:text-neutral-300 dark:hover:bg-[#1F2430]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>{formatDate(snap.savedAt, 'datetime')}</span>
                          </span>
                          {idx === 0 && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                                isSelected
                                  ? 'bg-white/20 text-white dark:bg-[#E4E4E7]/15 dark:text-[#E4E4E7]'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {t('history.latestBadge')}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs font-medium opacity-90">
                          {snap.title || t('common.untitled')}
                        </p>
                        <p className="mt-0.5 text-[10px] opacity-70">
                          {t('history.charsCount', { count: snap.charCount })}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Vista previa */}
            <div className="flex min-h-0 flex-col overflow-hidden bg-neutral-50/50 dark:bg-[#111318]">
              {activeSnapshot ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 bg-white px-4 py-2.5 dark:border-[#272B36] dark:bg-[#151820]">
                    <p className="min-w-0 flex-1 truncate text-xs font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                      {activeSnapshot.title || t('common.untitled')}
                    </p>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={handleRestore}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
                    >
                      {restoring ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      <span>{t('history.restoreBtn')}</span>
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto p-4">
                    <pre className="font-sans text-xs leading-relaxed whitespace-pre-wrap text-neutral-700 dark:text-[#E4E4E7]">
                      {activeSnapshot.content || '—'}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-6 text-xs text-neutral-400">
                  {t('history.selectPrompt')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

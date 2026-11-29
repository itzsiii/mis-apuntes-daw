import { useEffect, useRef, useState } from 'react';
import { Check, Layers, Plus, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export default function ManageFlashcardsModal({
  isOpen,
  onClose,
  noteTitle,
  cards = [],
  onSaveCards,
}) {
  const { t } = useLanguage();

  const [rows, setRows] = useState(() =>
    cards.length > 0
      ? cards.map((c, idx) => ({
          localId: `${c.id}-${idx}`,
          front: c.front || '',
          back: c.back || '',
        }))
      : [{ localId: `row-${Date.now()}`, front: '', back: '' }]
  );
  const [saving, setSaving] = useState(false);
  const lastAddedInputRef = useRef(null);
  const shouldFocusLastRef = useRef(false);

  useEffect(() => {
    if (shouldFocusLastRef.current) {
      lastAddedInputRef.current?.focus();
      shouldFocusLastRef.current = false;
    }
  }, [rows.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const validRows = rows.filter((r) => r.front.trim() && r.back.trim());

  const handleUpdateRow = (localId, field, value) => {
    setRows((prev) =>
      prev.map((r) => (r.localId === localId ? { ...r, [field]: value } : r))
    );
  };

  const handleDeleteRow = (localId) => {
    setRows((prev) => prev.filter((r) => r.localId !== localId));
  };

  const handleAddRow = () => {
    shouldFocusLastRef.current = true;
    setRows((prev) => [
      ...prev,
      {
        localId: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front: '',
        back: '',
      },
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveCards(
        validRows.map((r) => ({ front: r.front.trim(), back: r.back.trim() }))
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={t('flashcards.manageTitle')}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3.5 sm:px-6 dark:border-[#272B36]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {t('flashcards.manageTitle')}
                {noteTitle ? ` · ${noteTitle}` : ''}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('flashcards.manageSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-40 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lista editable */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-6">
            {rows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 py-8 text-center text-xs text-neutral-500 dark:border-[#272B36] dark:text-neutral-400">
                {t('flashcards.manageEmpty')}
              </div>
            ) : (
              <>
                <div className="hidden grid-cols-[28px_1fr_1fr_32px] gap-2 px-1 text-[11px] font-semibold tracking-wider text-neutral-400 uppercase sm:grid dark:text-neutral-500">
                  <span>#</span>
                  <span>{t('flashcards.frontLabel')}</span>
                  <span>{t('flashcards.backLabel')}</span>
                  <span />
                </div>

                {rows.map((row, idx) => {
                  const isLast = idx === rows.length - 1;
                  return (
                    <div
                      key={row.localId}
                      className="grid grid-cols-1 items-center gap-2 rounded-xl border border-neutral-200/80 bg-[#fbfbfa] p-2.5 sm:grid-cols-[28px_1fr_1fr_32px] sm:border-0 sm:bg-transparent sm:p-0 dark:border-[#272B36] dark:bg-[#14171E] sm:dark:bg-transparent"
                    >
                      <span className="hidden text-center font-mono text-[11px] text-neutral-400 sm:block">
                        {idx + 1}
                      </span>

                      <input
                        ref={isLast ? lastAddedInputRef : null}
                        type="text"
                        value={row.front}
                        onChange={(e) =>
                          handleUpdateRow(row.localId, 'front', e.target.value)
                        }
                        placeholder={t('flashcards.frontLabel')}
                        aria-label={`${t('flashcards.frontLabel')} ${idx + 1}`}
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
                      />

                      <input
                        type="text"
                        value={row.back}
                        onChange={(e) =>
                          handleUpdateRow(row.localId, 'back', e.target.value)
                        }
                        placeholder={t('flashcards.backLabel')}
                        aria-label={`${t('flashcards.backLabel')} ${idx + 1}`}
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
                      />

                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.localId)}
                        aria-label={t('flashcards.manageDeleteRow', { n: idx + 1 })}
                        title={t('flashcards.manageDeleteRow', { n: idx + 1 })}
                        className="inline-flex h-8 w-8 items-center justify-center justify-self-end rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </>
            )}

            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('flashcards.manageAddRow')}</span>
            </button>
          </div>

          {/* Pie */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-[#fbfbfa] px-4 py-3 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('flashcards.count', { count: validRows.length })}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-[#222733]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  {saving ? t('flashcards.manageSaving') : t('flashcards.manageSave')}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

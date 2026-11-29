import { useEffect, useRef, useState } from 'react';
import { Layers, Plus, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export default function AddFlashcardModal({ isOpen, onClose, onAdd }) {
  const { t } = useLanguage();
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [saving, setSaving] = useState(false);
  const frontRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      frontRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!front.trim() || !back.trim() || saving) return;
    setSaving(true);
    try {
      await onAdd(front.trim(), back.trim());
      setFront('');
      setBack('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('flashcards.addFormTitle')}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Layers className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('flashcards.addFormTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="quick-card-front"
              className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              {t('flashcards.frontLabel')}
            </label>
            <input
              ref={frontRef}
              id="quick-card-front"
              name="cardFront"
              type="text"
              required
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder={t('flashcards.frontPlaceholder')}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div>
            <label
              htmlFor="quick-card-back"
              className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              {t('flashcards.backLabel')}
            </label>
            <textarea
              id="quick-card-back"
              name="cardBack"
              rows={3}
              required
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder={t('flashcards.backPlaceholder')}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || !front.trim() || !back.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? t('flashcards.adding') : t('flashcards.saveCard')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

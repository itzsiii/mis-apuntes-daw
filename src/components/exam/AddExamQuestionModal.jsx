import { useEffect, useRef, useState } from 'react';
import { ClipboardCheck, Plus, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export default function AddExamQuestionModal({ isOpen, onClose, onAdd }) {
  const { t } = useLanguage();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState({ A: '', B: '', C: '', D: '' });
  const [correct, setCorrect] = useState('A');
  const [explanation, setExplanation] = useState('');
  const [saving, setSaving] = useState(false);
  const questionRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      questionRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const allOptionsFilled = ['A', 'B', 'C', 'D'].every((k) => options[k].trim().length > 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim() || !allOptionsFilled || saving) return;

    setSaving(true);
    try {
      await onAdd({
        question: question.trim(),
        options,
        correct,
        explanation: explanation.trim(),
      });
      setQuestion('');
      setOptions({ A: '', B: '', C: '', D: '' });
      setCorrect('A');
      setExplanation('');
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
      aria-label={t('exam.addFormTitle')}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('exam.addFormTitle')}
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
              htmlFor="exam-q-stem"
              className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
            >
              {t('exam.stemLabel')}
            </label>
            <textarea
              ref={questionRef}
              id="exam-q-stem"
              name="examQuestion"
              rows={2}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('exam.stemPlaceholder')}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {['A', 'B', 'C', 'D'].map((key) => (
              <div key={key}>
                <label
                  htmlFor={`exam-opt-${key}`}
                  className="mb-1 block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400"
                >
                  {t('exam.optionLabel', { key })}
                </label>
                <input
                  id={`exam-opt-${key}`}
                  name={`examOption${key}`}
                  type="text"
                  required
                  value={options[key]}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder={t('exam.optionPlaceholder', { key })}
                  className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exam-correct-select"
                className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                {t('exam.correctSelectLabel')}
              </label>
              <select
                id="exam-correct-select"
                name="examCorrect"
                value={correct}
                onChange={(e) => setCorrect(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              >
                {['A', 'B', 'C', 'D'].map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exam-explanation-input"
                className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                {t('exam.explanationOptional')}
              </label>
              <input
                id="exam-explanation-input"
                name="examExplanation"
                type="text"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder={t('exam.explanationPlaceholder')}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
            </div>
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
              disabled={saving || !question.trim() || !allOptionsFilled}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('exam.saveQuestion')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

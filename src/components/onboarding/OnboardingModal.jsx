import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FilePlus2,
  FolderPlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import LanguageToggle from '../ui/LanguageToggle';
import { useLanguage } from '../../hooks/useLanguage';
import { SUBJECT_EMOJIS } from '../../utils/seedData';

export default function OnboardingModal({
  isOpen,
  onSelectDawTemplate,
  onSelectCustomSubjects,
  onSelectBlank,
}) {
  const { t } = useLanguage();
  const [step, setStep] = useState('choose'); // 'choose' | 'custom'
  const [subjects, setSubjects] = useState([
    { id: 1, name: '', icon: '📘' },
    { id: 2, name: '', icon: '🧮' },
  ]);
  const [openEmojiIdx, setOpenEmojiIdx] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const runAction = async (fn) => {
    setError('');
    setSubmitting(true);
    try {
      await fn();
    } catch (err) {
      setError(t('onboarding.error', { message: err?.message || t('common.unknownError') }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const cleaned = subjects
      .map((s) => ({ name: s.name.trim(), icon: s.icon || '📁' }))
      .filter((s) => s.name.length > 0);

    if (cleaned.length === 0) {
      setError(t('onboarding.needOne'));
      return;
    }
    runAction(() => onSelectCustomSubjects(cleaned));
  };

  const addSubjectRow = () => {
    setSubjects((prev) => [
      ...prev,
      { id: Date.now(), name: '', icon: SUBJECT_EMOJIS[prev.length % SUBJECT_EMOJIS.length] },
    ]);
  };

  const updateSubject = (idx, patch) => {
    setSubjects((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const removeSubject = (idx) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t('onboarding.title')}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]">
        {/* Cabecera con selector ES / EN */}
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {t('onboarding.title')}
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {t('onboarding.subtitle')}
            </p>
          </div>
          <LanguageToggle className="shrink-0" />
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'choose' ? (
          <div className="space-y-3">
            {/* Opción A: Plantilla 1º DAW */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => runAction(onSelectDawTemplate)}
              className="flex w-full items-start gap-3.5 rounded-xl border border-neutral-200 bg-[#fbfbfa] p-4 text-left transition-all hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700/80 dark:bg-[#262626] dark:hover:border-neutral-500"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('onboarding.optionDawTitle')}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('onboarding.optionDawDesc')}
                </p>
              </div>
            </button>

            {/* Opción B: Crear mis propias asignaturas */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setError('');
                setStep('custom');
              }}
              className="flex w-full items-start gap-3.5 rounded-xl border border-neutral-200 bg-[#fbfbfa] p-4 text-left transition-all hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700/80 dark:bg-[#262626] dark:hover:border-neutral-500"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white dark:bg-blue-500">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('onboarding.optionCustomTitle')}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('onboarding.optionCustomDesc')}
                </p>
              </div>
            </button>

            {/* Opción C: Empezar en blanco */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => runAction(onSelectBlank)}
              className="flex w-full items-start gap-3.5 rounded-xl border border-neutral-200 bg-[#fbfbfa] p-4 text-left transition-all hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700/80 dark:bg-[#262626] dark:hover:border-neutral-500"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('onboarding.optionBlankTitle')}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('onboarding.optionBlankDesc')}
                </p>
              </div>
            </button>

            {submitting && (
              <div className="flex items-center justify-center gap-2 pt-2 text-xs text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('onboarding.creating')}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleCustomSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {t('onboarding.customHeading')}
              </span>
              <button
                type="button"
                onClick={addSubjectRow}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('onboarding.addSubject')}
              </button>
            </div>

            <div className="space-y-2.5">
              {subjects.map((subj, idx) => (
                <div key={subj.id} className="relative flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenEmojiIdx((prev) => (prev === idx ? null : idx))
                    }
                    title={t('onboarding.pickEmoji')}
                    aria-label={t('onboarding.pickEmoji')}
                    className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-base hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                  >
                    {subj.icon}
                  </button>

                  {openEmojiIdx === idx && (
                    <div className="absolute top-10 left-0 z-20 grid w-64 grid-cols-7 gap-1 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-neutral-700 dark:bg-[#262626]">
                      {SUBJECT_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            updateSubject(idx, { icon: em });
                            setOpenEmojiIdx(null);
                          }}
                          className="rounded p-1 text-base hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    id={`onboarding-subject-${idx}`}
                    name={`subject-${idx}`}
                    type="text"
                    value={subj.name}
                    onChange={(e) => updateSubject(idx, { name: e.target.value })}
                    placeholder={t('onboarding.subjectPlaceholder')}
                    aria-label={t('onboarding.subjectName')}
                    className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                  />

                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSubject(idx)}
                      aria-label={t('onboarding.removeSubject')}
                      className="rounded-lg p-2 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setStep('choose');
                }}
                className="rounded-lg px-3 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                {t('onboarding.back')}
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderPlus className="h-3.5 w-3.5" />
                )}
                <span>{t('onboarding.createSubjects')}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Plus,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import MarkdownPreview from '../editor/MarkdownPreview';
import { useLanguage } from '../../hooks/useLanguage';

export default function ExamSimulatorModal({
  isOpen,
  onClose,
  title,
  questions,
  bestStats,
  onCompleteAttempt,
  onMarkQuestionDoubt,
  onOpenAddQuestion,
}) {
  const { t } = useLanguage();
  const [roundQuestions, setRoundQuestions] = useState(questions);
  const [isPartialRound, setIsPartialRound] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [failedQuestions, setFailedQuestions] = useState([]);
  const [markedDoubt, setMarkedDoubt] = useState(false);
  const [finished, setFinished] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const currentQuestion = roundQuestions[currentIndex] || null;
  const totalInRound = roundQuestions.length;
  const hasAnswered = selectedKey !== null;

  const handleSelectOption = useCallback(
    (key) => {
      if (!currentQuestion || hasAnswered) return;
      const upper = key.toUpperCase();
      if (!currentQuestion.options.some((o) => o.key === upper)) return;

      setSelectedKey(upper);
      setMarkedDoubt(false);
      if (upper === currentQuestion.correct) {
        setCorrectCount((c) => c + 1);
      } else {
        setFailedQuestions((prev) =>
          prev.some((q) => q.id === currentQuestion.id)
            ? prev
            : [...prev, currentQuestion]
        );
      }
    },
    [currentQuestion, hasAnswered]
  );

  const handleMarkDoubt = () => {
    if (!currentQuestion || selectedKey !== currentQuestion.correct || markedDoubt) {
      return;
    }
    setMarkedDoubt(true);
    setFailedQuestions((prev) =>
      prev.some((q) => q.id === currentQuestion.id)
        ? prev
        : [...prev, currentQuestion]
    );
    onMarkQuestionDoubt?.(currentQuestion);
  };

  const handleNext = useCallback(() => {
    if (!hasAnswered) return;
    if (currentIndex + 1 < totalInRound) {
      setCurrentIndex((i) => i + 1);
      setSelectedKey(null);
      setMarkedDoubt(false);
    } else {
      setFinished(true);
      if (!isPartialRound && totalInRound > 0 && onCompleteAttempt) {
        const prevRatio =
          bestStats?.total > 0 ? (bestStats.bestScore || 0) / bestStats.total : -1;
        const nextRatio = correctCount / totalInRound;
        if (nextRatio >= prevRatio) {
          setIsNewRecord(true);
        }
        onCompleteAttempt(correctCount, totalInRound);
      }
    }
  }, [
    hasAnswered,
    currentIndex,
    totalInRound,
    isPartialRound,
    onCompleteAttempt,
    bestStats,
    correctCount,
  ]);

  const startRound = (nextQuestions, partial) => {
    setRoundQuestions(nextQuestions);
    setIsPartialRound(partial);
    setCurrentIndex(0);
    setSelectedKey(null);
    setCorrectCount(0);
    setFailedQuestions([]);
    setMarkedDoubt(false);
    setFinished(false);
    setIsNewRecord(false);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (finished) return;

      if (!hasAnswered && /^[a-dA-D]$/.test(e.key)) {
        e.preventDefault();
        handleSelectOption(e.key.toUpperCase());
      } else if (
        hasAnswered &&
        (e.key === 'Enter' || e.code === 'Space' || e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, finished, hasAnswered, onClose, handleSelectOption, handleNext]);

  if (!isOpen) return null;

  const progressPercent =
    totalInRound > 0
      ? Math.round(((finished ? totalInRound : currentIndex + (hasAnswered ? 1 : 0)) / totalInRound) * 100)
      : 0;

  const scoreOn10 =
    totalInRound > 0 ? ((correctCount / totalInRound) * 10).toFixed(1) : '0.0';
  const scorePercent =
    totalInRound > 0 ? Math.round((correctCount / totalInRound) * 100) : 0;

  const gradeBadge = (() => {
    if (scorePercent >= 90) return t('exam.gradeExcellent');
    if (scorePercent >= 70) return t('exam.gradeGood');
    if (scorePercent >= 50) return t('exam.gradePass');
    return t('exam.gradeFail');
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('exam.modalAria', { title })}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-6 dark:border-[#272B36]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white dark:bg-blue-500">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {title}
              </h2>
              {totalInRound > 0 && !finished && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {t('exam.questionOf', {
                    current: currentIndex + 1,
                    total: totalInRound,
                  })}
                  {isPartialRound ? ` · ${t('exam.round')}` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenAddQuestion && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddQuestion();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('exam.addQuestionBtn')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t('exam.closeAria')}
              className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        {totalInRound > 0 && (
          <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800">
            <div
              className="h-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {totalInRound === 0 ? (
            <div className="py-10 text-center">
              <Sparkles className="mx-auto mb-3 h-8 w-8 text-neutral-400" />
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                {t('exam.emptyTitle')}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {t('exam.emptyHint')}
              </p>
            </div>
          ) : finished ? (
            <div className="py-4 text-center">
              <div
                className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
                  scorePercent >= 50
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                    : 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                }`}
              >
                {isNewRecord ? (
                  <Trophy className="h-7 w-7" />
                ) : (
                  <Award className="h-7 w-7" />
                )}
              </div>

              <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                {t('exam.summaryTitle')}
              </h3>

              <div className="mt-3 flex items-baseline justify-center gap-2">
                <span className="text-4xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                  {scoreOn10}
                </span>
                <span className="text-sm text-neutral-400">/ 10</span>
              </div>

              <p className="mt-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                {t('exam.correctCount', { correct: correctCount, total: totalInRound })} (
                {scorePercent}%) · {gradeBadge}
              </p>

              {isNewRecord && !isPartialRound && (
                <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <Trophy className="h-3.5 w-3.5" />
                  {t('exam.newRecord')}
                </div>
              )}

              {bestStats?.total > 0 && !isPartialRound && (
                <p className="mt-2 text-xs text-neutral-400 dark:text-neutral-500">
                  {t('exam.bestScore', {
                    best: bestStats.bestScore,
                    total: bestStats.total,
                  })}{' '}
                  · {t('exam.attempts', { count: bestStats.attempts || 1 })}
                </p>
              )}

              {isPartialRound && (
                <p className="mt-2 text-xs text-neutral-400 dark:text-neutral-500">
                  {t('exam.partialNotice')}
                </p>
              )}

              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                {failedQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startRound(failedQuestions, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t('exam.retryFailed')} ({failedQuestions.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startRound(questions, false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('exam.retryAll')}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          ) : (
            <div>
              {currentQuestion.noteTitle && (
                <div className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {t('exam.sourceNote', { title: currentQuestion.noteTitle })}
                  </span>
                </div>
              )}

              {/* Enunciado con soporte Markdown */}
              <div className="mb-4 rounded-xl border border-neutral-200/80 bg-[#fbfbfa] p-4 dark:border-[#272B36] dark:bg-[#111318]">
                <MarkdownPreview
                  content={currentQuestion.question}
                  allowHideAnswers={false}
                />
              </div>

              {/* Opciones A-D */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt) => {
                  const isSelected = selectedKey === opt.key;
                  const isCorrectOpt = opt.key === currentQuestion.correct;

                  let cardStyle =
                    'border-neutral-200 bg-white hover:border-neutral-400 hover:bg-neutral-50 dark:border-[#272B36] dark:bg-[#111318] dark:hover:border-[#3A4254] dark:hover:bg-[#1E222B]';
                  let keyBadge =
                    'bg-neutral-100 text-neutral-700 dark:bg-[#222733] dark:text-[#E4E4E7]';

                  if (hasAnswered) {
                    if (isCorrectOpt) {
                      cardStyle =
                        'border-emerald-500 bg-emerald-50/70 dark:border-emerald-600 dark:bg-emerald-950/40';
                      keyBadge = 'bg-emerald-600 text-white';
                    } else if (isSelected) {
                      cardStyle =
                        'border-red-400 bg-red-50/70 dark:border-red-700 dark:bg-red-950/40';
                      keyBadge = 'bg-red-600 text-white';
                    } else {
                      cardStyle =
                        'border-neutral-200/60 bg-neutral-50/40 opacity-60 dark:border-[#272B36]/60 dark:bg-[#111318]';
                    }
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handleSelectOption(opt.key)}
                      aria-label={t('exam.optionAria', { key: opt.key })}
                      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-default ${cardStyle}`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${keyBadge}`}
                      >
                        {opt.key}
                      </span>
                      <div className="min-w-0 flex-1 text-sm">
                        <MarkdownPreview
                          content={opt.text}
                          allowHideAnswers={false}
                        />
                      </div>
                      {hasAnswered && isCorrectOpt && (
                        <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {hasAnswered && isSelected && !isCorrectOpt && (
                        <XCircle className="mt-1 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Feedback instantáneo + explicación + control de "Lo acerté dudando" */}
              {hasAnswered && (
                <div
                  className={`mt-4 rounded-xl border p-3.5 text-xs ${
                    selectedKey === currentQuestion.correct
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                      : 'border-red-200 bg-red-50/80 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {selectedKey === currentQuestion.correct
                        ? t('exam.correct')
                        : t('exam.incorrect', { key: currentQuestion.correct })}
                    </p>

                    {selectedKey === currentQuestion.correct && (
                      <button
                        type="button"
                        disabled={markedDoubt}
                        onClick={handleMarkDoubt}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          markedDoubt
                            ? 'border-amber-300 bg-amber-100/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'border-emerald-300/80 bg-white/80 text-emerald-800 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900 dark:border-emerald-800/70 dark:bg-[#111318] dark:text-emerald-200 dark:hover:border-amber-700 dark:hover:bg-amber-950/40 dark:hover:text-amber-300'
                        }`}
                      >
                        {markedDoubt ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>{t('exam.doubtMarked')}</span>
                          </>
                        ) : (
                          <>
                            <HelpCircle className="h-3 w-3" />
                            <span>{t('exam.doubtBtn')}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  {currentQuestion.explanation && (
                    <div className="mt-1.5 text-neutral-700 dark:text-neutral-300">
                      <span className="font-medium">{t('exam.explanation')}: </span>
                      <MarkdownPreview
                        content={currentQuestion.explanation}
                        allowHideAnswers={false}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie */}
        {totalInRound > 0 && !finished && (
          <div className="flex items-center justify-between gap-3 border-t border-neutral-200 bg-[#fbfbfa] px-4 py-3 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
              {hasAnswered ? t('exam.continueHint') : t('exam.answerHint')}
            </span>

            {hasAnswered && (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <span>
                  {currentIndex + 1 < totalInRound
                    ? t('exam.next')
                    : t('exam.finish')}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

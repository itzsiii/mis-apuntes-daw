import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function FlashcardModal({
  isOpen,
  onClose,
  title,
  cards,
  statsByNoteId,
  targetNotesForAdd = [],
  targetCsvBody = null,
  onMarkCard,
  onResetProgress,
  onAddCard,
}) {
  const { t } = useLanguage();
  const [sessionCards, setSessionCards] = useState(cards);
  const [queue, setQueue] = useState(() => {
    const pending = cards.filter(
      (c) => statsByNoteId?.[c.noteId]?.[c.id] !== 'mastered'
    );
    return pending.length > 0 ? pending : cards;
  });
  const [roundTurn, setRoundTurn] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const [showAddForm, setShowAddForm] = useState(cards.length === 0);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState(
    () => targetNotesForAdd[0]?.id || cards[0]?.noteId || ''
  );
  const [addingCard, setAddingCard] = useState(false);
  const [addFeedback, setAddFeedback] = useState('');
  const frontInputRef = useRef(null);

  useEffect(() => {
    if (showAddForm) {
      frontInputRef.current?.focus();
    }
  }, [showAddForm]);

  const currentCard = queue[0] || null;

  const masteredCount = useMemo(() => {
    return sessionCards.filter(
      (c) => statsByNoteId?.[c.noteId]?.[c.id] === 'mastered'
    ).length;
  }, [sessionCards, statsByNoteId]);

  const totalCount = sessionCards.length;
  const progressPercent =
    totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;

  const handleToggleFlip = useCallback(() => {
    if (!currentCard) return;
    setIsFlipped((prev) => !prev);
  }, [currentCard]);

  const handleReviewAgain = useCallback(() => {
    if (!currentCard) return;
    onMarkCard?.(currentCard.noteId, currentCard.id, 'review');
    setIsFlipped(false);
    setRoundTurn((turn) => turn + 1);
    setQueue((prev) => {
      if (prev.length <= 1) return [...prev];
      return [...prev.slice(1), prev[0]];
    });
  }, [currentCard, onMarkCard]);

  const handleMastered = useCallback(() => {
    if (!currentCard) return;
    onMarkCard?.(currentCard.noteId, currentCard.id, 'mastered');
    setIsFlipped(false);
    setRoundTurn((turn) => turn + 1);
    setQueue((prev) => prev.slice(1));
  }, [currentCard, onMarkCard]);

  const handleShuffle = () => {
    setIsFlipped(false);
    setRoundTurn((turn) => turn + 1);
    setQueue((prev) => shuffleArray(prev));
  };

  const handleReset = () => {
    onResetProgress?.(sessionCards);
    setIsFlipped(false);
    setRoundTurn((turn) => turn + 1);
    setQueue([...sessionCards]);
  };

  const handleStudyAgainAll = () => {
    setIsFlipped(false);
    setRoundTurn((turn) => turn + 1);
    setQueue([...sessionCards]);
  };

  const handleAddCardSubmit = async (e) => {
    e.preventDefault();
    const frontTrimmed = newFront.trim();
    const backTrimmed = newBack.trim();
    const targetId = selectedNoteId || targetNotesForAdd[0]?.id;

    if (!frontTrimmed || !backTrimmed || !targetId || !onAddCard || addingCard) {
      return;
    }

    setAddingCard(true);
    setAddFeedback('');
    try {
      const createdCard = await onAddCard(
        targetId,
        frontTrimmed,
        backTrimmed,
        targetCsvBody,
        t('flashcards.csvHeader')
      );
      if (createdCard) {
        setSessionCards((prev) => [...prev, createdCard]);
        setQueue((prev) => [...prev, createdCard]);
      }
      setNewFront('');
      setNewBack('');
      setAddFeedback(t('flashcards.addedOk'));
      setTimeout(() => setAddFeedback(''), 2500);
      frontInputRef.current?.focus();
    } finally {
      setAddingCard(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showAddForm) {
          setShowAddForm(false);
        } else {
          onClose();
        }
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleFlip();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleReviewAgain();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleMastered();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    showAddForm,
    onClose,
    handleToggleFlip,
    handleReviewAgain,
    handleMastered,
  ]);

  if (!isOpen) return null;

  const countLabel = t('flashcards.count', { count: totalCount });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('flashcards.modalAria', { title: title || t('flashcards.defaultTitle') })}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-[#1e1e1e]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3 sm:px-6 dark:border-neutral-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {title || t('flashcards.defaultTitle')}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {countLabel} · {t('flashcards.inRound', { count: queue.length })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleShuffle}
              disabled={queue.length < 2}
              title={t('flashcards.shuffleTitle')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('flashcards.shuffle')}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={totalCount === 0}
              title={t('flashcards.resetTitle')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('flashcards.reset')}</span>
            </button>

            {targetNotesForAdd.length > 0 && onAddCard && (
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  showAddForm
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'border border-neutral-200 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('flashcards.newCard')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t('flashcards.closeAria')}
              className="ml-1 rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="border-b border-neutral-100 bg-[#fbfbfa] px-4 py-2.5 sm:px-6 dark:border-neutral-800/80 dark:bg-[#191919]">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              {t('flashcards.mastered', { done: masteredCount, total: totalCount })}
            </span>
            <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
              {progressPercent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out dark:bg-emerald-400"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Formulario "+ Nueva tarjeta" */}
        {showAddForm && (
          <form
            onSubmit={handleAddCardSubmit}
            className="border-b border-neutral-200 bg-neutral-50/90 px-4 py-3.5 sm:px-6 dark:border-neutral-800 dark:bg-[#242424]"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                {t('flashcards.addFormTitle')}
              </span>
              {addFeedback && (
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {addFeedback}
                </span>
              )}
            </div>

            {targetNotesForAdd.length > 1 && (
              <div className="mb-2.5">
                <label
                  htmlFor="flashcard-target-note"
                  className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400"
                >
                  {t('flashcards.targetNote')}
                </label>
                <select
                  id="flashcard-target-note"
                  name="targetNote"
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-400 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  {targetNotesForAdd.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title || t('common.untitled')}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                ref={frontInputRef}
                id="flashcard-new-front"
                name="flashcardFront"
                type="text"
                required
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder={t('flashcards.frontPlaceholder')}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
              <input
                id="flashcard-new-back"
                name="flashcardBack"
                type="text"
                required
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder={t('flashcards.backPlaceholder')}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
            </div>

            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                {t('common.close')}
              </button>
              <button
                type="submit"
                disabled={addingCard || !newFront.trim() || !newBack.trim()}
                className="rounded-lg bg-neutral-900 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                {addingCard ? t('flashcards.adding') : t('flashcards.saveCard')}
              </button>
            </div>
          </form>
        )}

        {/* Cuerpo */}
        <div className="flex flex-1 flex-col justify-center overflow-y-auto p-4 sm:p-7">
          {totalCount === 0 ? (
            <div className="py-10 text-center">
              <Sparkles className="mx-auto mb-3 h-8 w-8 text-neutral-400" />
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                {t('flashcards.emptyTitle')}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {t('flashcards.emptyHint')}
              </p>
            </div>
          ) : !currentCard ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Award className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                {t('flashcards.roundDone')}
              </h3>
              <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">
                {t('flashcards.roundSummary', { done: masteredCount, total: countLabel })}
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStudyAgainAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('flashcards.studyAgain')}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  {t('flashcards.reset')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {currentCard.noteTitle && (
                <div className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-[11px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="truncate">{currentCard.noteTitle}</span>
                </div>
              )}

              <div className="flashcard-scene w-full">
                <button
                  key={`${currentCard.noteId}-${currentCard.id}-${roundTurn}`}
                  type="button"
                  onClick={handleToggleFlip}
                  aria-label={
                    isFlipped ? t('flashcards.unflipAria') : t('flashcards.flipAria')
                  }
                  className={`flashcard-inner block min-h-[230px] w-full cursor-pointer text-left focus:outline-none sm:min-h-[260px] ${
                    isFlipped ? 'is-flipped' : ''
                  }`}
                >
                  {/* Anverso */}
                  <div className="flashcard-face absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border border-neutral-200 bg-[#fbfbfa] p-6 shadow-xs transition-colors hover:border-neutral-300 dark:border-neutral-700/80 dark:bg-[#252525] dark:hover:border-neutral-600">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-neutral-600 uppercase dark:bg-neutral-800 dark:text-neutral-400">
                        {t('flashcards.frontLabel')}
                      </span>
                      {statsByNoteId?.[currentCard.noteId]?.[currentCard.id] ===
                        'review' && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          {t('flashcards.inReview')}
                        </span>
                      )}
                      {statsByNoteId?.[currentCard.noteId]?.[currentCard.id] ===
                        'mastered' && (
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {t('flashcards.isMastered')}
                        </span>
                      )}
                    </div>

                    <div className="my-auto py-4 text-center">
                      <code className="inline-block max-w-full rounded-xl bg-neutral-900 px-4 py-2.5 font-mono text-base font-medium break-words whitespace-pre-wrap text-neutral-50 shadow-xs sm:text-lg dark:bg-neutral-950 dark:text-emerald-300">
                        {currentCard.front}
                      </code>
                    </div>

                    <p className="text-center text-[11px] text-neutral-400 dark:text-neutral-500">
                      {t('flashcards.flipHintPre')}{' '}
                      <kbd className="rounded border border-neutral-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-neutral-700">
                        {t('flashcards.keySpace')}
                      </kbd>{' '}
                      {t('flashcards.flipHintPost')}
                    </p>
                  </div>

                  {/* Reverso */}
                  <div className="flashcard-face flashcard-face-back absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#1b2722]">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-800 uppercase dark:bg-emerald-950/80 dark:text-emerald-300">
                        {t('flashcards.backLabel')}
                      </span>
                      <span className="max-w-[55%] truncate font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                        {currentCard.front}
                      </span>
                    </div>

                    <div className="my-auto py-4 text-center">
                      <p className="text-base leading-relaxed font-medium break-words whitespace-pre-wrap text-neutral-900 sm:text-lg dark:text-neutral-100">
                        {currentCard.back}
                      </p>
                    </div>

                    <p className="text-center text-[11px] text-neutral-400 dark:text-neutral-500">
                      {t('flashcards.unflipHintPre')}{' '}
                      <kbd className="rounded border border-neutral-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-neutral-700">
                        {t('flashcards.keySpace')}
                      </kbd>{' '}
                      {t('flashcards.unflipHintPost')}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Botones inferiores */}
        {currentCard && (
          <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 bg-[#fbfbfa] px-4 py-3.5 sm:px-6 dark:border-neutral-800 dark:bg-[#191919]">
            <button
              type="button"
              onClick={handleReviewAgain}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 sm:text-sm dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>{t('flashcards.reviewAgain')}</span>
              <kbd className="hidden rounded border border-amber-300 px-1.5 py-0.5 font-mono text-[10px] sm:inline dark:border-amber-800">
                ←
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleMastered}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 sm:text-sm dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t('flashcards.knowIt')}</span>
              <kbd className="hidden rounded border border-emerald-400/50 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                →
              </kbd>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

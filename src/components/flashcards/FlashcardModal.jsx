import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  FileText,
  Keyboard,
  Layers,
  Plus,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import {
  getCardStat,
  isCardDue,
  isCardUpToDate,
  isTolerantAnswerMatch,
  LEITNER_INTERVALS,
} from '../../utils/srs';

const MICRO_ROUND_SIZE = 10;
const SWIPE_THRESHOLD_PX = 85;

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function selectInitialPendingCards(cards, statsByNoteId, noteRefDatesById, today) {
  const due = cards.filter((c) => {
    const stat = getCardStat(
      statsByNoteId?.[c.noteId],
      c,
      noteRefDatesById?.[c.noteId],
      today
    );
    return isCardDue(stat, today);
  });
  return due.length > 0 ? due : cards;
}

export default function FlashcardModal({
  isOpen,
  onClose,
  title,
  cards,
  statsByNoteId,
  noteRefDatesById = {},
  targetNotesForAdd = [],
  targetCsvBody = null,
  roundSize = MICRO_ROUND_SIZE,
  onMarkCard,
  onResetProgress,
  onAddCard,
}) {
  const { t } = useLanguage();
  const today = toDateInputValue();
  const initialRoundSize = Math.max(1, Number(roundSize) || MICRO_ROUND_SIZE);

  const [sessionCards, setSessionCards] = useState(cards);
  const [queue, setQueue] = useState(() =>
    selectInitialPendingCards(cards, statsByNoteId, noteRefDatesById, today).slice(
      0,
      initialRoundSize
    )
  );
  const [remainingPool, setRemainingPool] = useState(() =>
    selectInitialPendingCards(cards, statsByNoteId, noteRefDatesById, today).slice(
      initialRoundSize
    )
  );
  const [blockTotal, setBlockTotal] = useState(() =>
    Math.min(
      initialRoundSize,
      selectInitialPendingCards(cards, statsByNoteId, noteRefDatesById, today).length
    )
  );
  const [roundTurn, setRoundTurn] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isReversed, setIsReversed] = useState(false);

  // Selector de modo: 'flip' (Voltear tarjetas) | 'write' (Respuesta escrita)
  const [studyMode, setStudyMode] = useState('flip');
  const [writtenAnswer, setWrittenAnswer] = useState('');
  const [writtenStatus, setWrittenStatus] = useState(null); // null | 'exact' | 'mismatch'
  const writeInputRef = useRef(null);

  // Gestos táctiles / swipe horizontal
  const [swipeX, setSwipeX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    lockedAxis: null,
  });
  const suppressClickRef = useRef(false);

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
  const currentStat = currentCard
    ? getCardStat(
        statsByNoteId?.[currentCard.noteId],
        currentCard,
        noteRefDatesById?.[currentCard.noteId],
        today
      )
    : null;

  useEffect(() => {
    if (
      isOpen &&
      studyMode === 'write' &&
      currentCard &&
      !writtenStatus &&
      !showAddForm
    ) {
      writeInputRef.current?.focus();
    }
  }, [isOpen, studyMode, currentCard, writtenStatus, showAddForm, roundTurn]);

  const upToDateCount = useMemo(() => {
    return sessionCards.filter((c) => {
      const stat = getCardStat(
        statsByNoteId?.[c.noteId],
        c,
        noteRefDatesById?.[c.noteId],
        today
      );
      return isCardUpToDate(stat, today);
    }).length;
  }, [sessionCards, statsByNoteId, noteRefDatesById, today]);

  const totalCount = sessionCards.length;
  const progressPercent =
    totalCount > 0 ? Math.round((upToDateCount / totalCount) * 100) : 0;
  const currentPosition =
    blockTotal > 0 && queue.length > 0
      ? Math.min(blockTotal, Math.max(0, blockTotal - queue.length) + 1)
      : 0;

  const frontContent = currentCard
    ? isReversed
      ? currentCard.back
      : currentCard.front
    : '';
  const backContent = currentCard
    ? isReversed
      ? currentCard.front
      : currentCard.back
    : '';
  const frontSideLabel = isReversed
    ? t('flashcards.backLabel')
    : t('flashcards.frontLabel');
  const backSideLabel = isReversed
    ? t('flashcards.frontLabel')
    : t('flashcards.backLabel');

  const clearCardTransientState = useCallback(() => {
    setIsFlipped(false);
    setWrittenAnswer('');
    setWrittenStatus(null);
    setSwipeX(0);
    setIsDragging(false);
  }, []);

  const handleToggleFlip = useCallback(() => {
    if (!currentCard || studyMode !== 'flip') return;
    setIsFlipped((prev) => !prev);
  }, [currentCard, studyMode]);

  const handleReviewAgain = useCallback(() => {
    if (!currentCard) return;
    onMarkCard?.(currentCard.noteId, currentCard, 'review');
    clearCardTransientState();
    setRoundTurn((turn) => turn + 1);
    setQueue((prev) => {
      if (prev.length <= 1) return [...prev];
      return [...prev.slice(1), prev[0]];
    });
  }, [currentCard, onMarkCard, clearCardTransientState]);

  const handleMastered = useCallback(() => {
    if (!currentCard) return;
    onMarkCard?.(currentCard.noteId, currentCard, 'mastered');
    clearCardTransientState();
    setRoundTurn((turn) => turn + 1);
    setQueue((prev) => prev.slice(1));
  }, [currentCard, onMarkCard, clearCardTransientState]);

  const handleStartNextMicroRound = () => {
    if (remainingPool.length === 0) return;
    const nextBlock = remainingPool.slice(0, MICRO_ROUND_SIZE);
    const nextRest = remainingPool.slice(MICRO_ROUND_SIZE);
    clearCardTransientState();
    setQueue(nextBlock);
    setRemainingPool(nextRest);
    setBlockTotal(nextBlock.length);
    setRoundTurn((turn) => turn + 1);
  };

  const handleShuffle = () => {
    const combined = shuffleArray([...queue, ...remainingPool]);
    const nextBlock = combined.slice(0, MICRO_ROUND_SIZE);
    clearCardTransientState();
    setQueue(nextBlock);
    setRemainingPool(combined.slice(MICRO_ROUND_SIZE));
    setBlockTotal(nextBlock.length);
    setRoundTurn((turn) => turn + 1);
  };

  const handleReset = () => {
    onResetProgress?.(sessionCards);
    const nextBlock = sessionCards.slice(0, MICRO_ROUND_SIZE);
    clearCardTransientState();
    setQueue(nextBlock);
    setRemainingPool(sessionCards.slice(MICRO_ROUND_SIZE));
    setBlockTotal(nextBlock.length);
    setRoundTurn((turn) => turn + 1);
  };

  const handleStudyAgainAll = () => {
    const nextBlock = sessionCards.slice(0, MICRO_ROUND_SIZE);
    clearCardTransientState();
    setQueue(nextBlock);
    setRemainingPool(sessionCards.slice(MICRO_ROUND_SIZE));
    setBlockTotal(nextBlock.length);
    setRoundTurn((turn) => turn + 1);
  };

  const handleSwitchStudyMode = (nextMode) => {
    if (nextMode === studyMode) return;
    clearCardTransientState();
    setStudyMode(nextMode);
  };

  const handleCheckWrittenAnswer = (e) => {
    e.preventDefault();
    if (!currentCard || !writtenAnswer.trim() || writtenStatus) return;
    const isExact = isTolerantAnswerMatch(writtenAnswer, backContent);
    setWrittenStatus(isExact ? 'exact' : 'mismatch');
  };

  // --- Eventos táctiles / puntero para swipe horizontal (solo en modo voltear) ---
  const handleCardPointerDown = (e) => {
    if (!currentCard || studyMode !== 'flip') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
    };
  };

  const handleCardPointerMove = (e) => {
    if (studyMode !== 'flip') return;
    const state = dragRef.current;
    if (!state.active) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        state.lockedAxis = 'y';
        state.active = false;
        return;
      }
      state.lockedAxis = 'x';
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    if (state.lockedAxis === 'x') {
      setSwipeX(Math.max(-180, Math.min(180, dx)));
    }
  };

  const finishPointerGesture = (e) => {
    const state = dragRef.current;
    if (!state.active && state.lockedAxis !== 'x') return;

    const wasHorizontal = state.lockedAxis === 'x';
    const dx = wasHorizontal ? e.clientX - state.startX : 0;

    dragRef.current = {
      active: false,
      startX: 0,
      startY: 0,
      lockedAxis: null,
    };
    setIsDragging(false);

    if (wasHorizontal) {
      if (dx >= SWIPE_THRESHOLD_PX) {
        suppressClickRef.current = true;
        handleMastered();
        return;
      }
      if (dx <= -SWIPE_THRESHOLD_PX) {
        suppressClickRef.current = true;
        handleReviewAgain();
        return;
      }
      if (Math.abs(dx) > 12) {
        suppressClickRef.current = true;
      }
      setSwipeX(0);
    }
  };

  const handleCardClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    handleToggleFlip();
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
        if (queue.length < MICRO_ROUND_SIZE && remainingPool.length === 0) {
          setQueue((prev) => [...prev, createdCard]);
          setBlockTotal((prev) => prev + 1);
        } else {
          setRemainingPool((prev) => [...prev, createdCard]);
        }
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

      if (studyMode === 'write') {
        if (writtenStatus === 'exact' && e.key === 'Enter') {
          e.preventDefault();
          handleMastered();
        }
        return;
      }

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
    studyMode,
    writtenStatus,
    onClose,
    handleToggleFlip,
    handleReviewAgain,
    handleMastered,
  ]);

  if (!isOpen) return null;

  const countLabel = t('flashcards.count', { count: totalCount });
  const isMicroRoundComplete = !currentCard && remainingPool.length > 0;
  const swipeRightOpacity = swipeX > 16 ? Math.min(1, swipeX / SWIPE_THRESHOLD_PX) : 0;
  const swipeLeftOpacity = swipeX < -16 ? Math.min(1, -swipeX / SWIPE_THRESHOLD_PX) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('flashcards.modalAria', { title: title || t('flashcards.defaultTitle') })}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3 sm:px-6 dark:border-[#272B36]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {title || t('flashcards.defaultTitle')}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {currentCard && currentPosition > 0 ? (
                  <>
                    <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                      {t('flashcards.cardPosition', {
                        current: currentPosition,
                        total: blockTotal,
                      })}
                    </span>
                    {remainingPool.length > 0
                      ? ` · ${t('flashcards.inQueue', { count: remainingPool.length })}`
                      : ''}
                  </>
                ) : (
                  <>
                    {countLabel} · {t('flashcards.inRound', { count: queue.length })}
                    {remainingPool.length > 0
                      ? ` · ${t('flashcards.inQueue', { count: remainingPool.length })}`
                      : ''}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsReversed((prev) => !prev);
                clearCardTransientState();
              }}
              aria-pressed={isReversed}
              title={t('flashcards.swapSidesTitle')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isReversed
                  ? 'bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]'
                  : 'border border-neutral-200 text-neutral-700 hover:bg-neutral-100 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('flashcards.swapSides')}</span>
            </button>

            <button
              type="button"
              onClick={handleShuffle}
              disabled={queue.length + remainingPool.length < 2}
              title={t('flashcards.shuffleTitle')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('flashcards.shuffle')}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={totalCount === 0}
              title={t('flashcards.resetTitle')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t('flashcards.reset')}</span>
            </button>

            {targetNotesForAdd.length > 0 && onAddCard && (
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  showAddForm
                    ? 'bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]'
                    : 'border border-neutral-200 text-neutral-700 hover:bg-neutral-100 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('flashcards.newCard')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t('flashcards.closeAria')}
              className="ml-1 rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Barra de progreso + Selector de modo (Voltear vs Escribir respuesta) */}
        <div className="border-b border-neutral-100 bg-[#fbfbfa] px-4 py-2.5 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-neutral-700 dark:text-[#E4E4E7]">
                {t('flashcards.mastered', { done: upToDateCount, total: totalCount })}
              </span>
              <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                ({progressPercent}%)
              </span>
            </div>

            {totalCount > 0 && (
              <div className="inline-flex items-center rounded-lg bg-neutral-200/70 p-0.5 text-[11px] dark:bg-[#111318]">
                <button
                  type="button"
                  onClick={() => handleSwitchStudyMode('flip')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    studyMode === 'flip'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                  }`}
                >
                  <RotateCw className="h-3 w-3" />
                  <span>{t('flashcards.modeFlip')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchStudyMode('write')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    studyMode === 'write'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                  }`}
                >
                  <Keyboard className="h-3 w-3" />
                  <span>{t('flashcards.modeWrite')}</span>
                </button>
              </div>
            )}
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#252A36]">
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
            className="border-b border-neutral-200 bg-neutral-50/90 px-4 py-3.5 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-800 dark:text-[#E4E4E7]">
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
                  className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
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
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
              />
              <input
                id="flashcard-new-back"
                name="flashcardBack"
                type="text"
                required
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder={t('flashcards.backPlaceholder')}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
              />
            </div>

            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-[#222733]"
              >
                {t('common.close')}
              </button>
              <button
                type="submit"
                disabled={addingCard || !newFront.trim() || !newBack.trim()}
                className="rounded-lg bg-neutral-900 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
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
              <p className="text-sm font-medium text-neutral-800 dark:text-[#E4E4E7]">
                {t('flashcards.emptyTitle')}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {t('flashcards.emptyHint')}
              </p>
            </div>
          ) : isMicroRoundComplete ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Award className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-[#E4E4E7]">
                {t('flashcards.microRoundDone', { count: blockTotal })}
              </h3>
              <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">
                {t('flashcards.microRoundRemaining', { count: remainingPool.length })}
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStartNextMicroRound}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 dark:hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {remainingPool.length >= MICRO_ROUND_SIZE
                    ? t('flashcards.doTenMore')
                    : t('flashcards.doMore', { count: remainingPool.length })}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-neutral-200 px-4 py-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
                >
                  {t('flashcards.finishToday')}
                </button>
              </div>
            </div>
          ) : !currentCard ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Award className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-[#E4E4E7]">
                {t('flashcards.roundDone')}
              </h3>
              <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">
                {t('flashcards.roundSummary', { done: upToDateCount, total: countLabel })}
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStudyAgainAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('flashcards.studyAgain')}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#2E3442] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
                >
                  {t('flashcards.reset')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#222733]"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {currentCard.noteTitle && (
                <div className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-[11px] text-neutral-600 dark:bg-[#222733] dark:text-neutral-300">
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="truncate">{currentCard.noteTitle}</span>
                </div>
              )}

              {studyMode === 'write' ? (
                /* Modo Respuesta escrita (Active Recall puro) */
                <div className="w-full rounded-2xl border border-neutral-200 bg-[#fbfbfa] p-5 shadow-xs sm:p-6 dark:border-[#2C3240] dark:bg-[#1E222B]">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-neutral-600 uppercase dark:bg-[#272D39] dark:text-neutral-300">
                      {frontSideLabel}
                    </span>
                    {currentStat && (
                      <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#272D39] dark:text-slate-300">
                        {t('flashcards.boxLabel', { box: currentStat.box })} ·{' '}
                        {t('flashcards.boxDays', {
                          days: LEITNER_INTERVALS[currentStat.box] || 1,
                        })}
                      </span>
                    )}
                  </div>

                  <div className="py-3 text-center">
                    {isReversed ? (
                      <p className="text-base leading-relaxed font-medium break-words whitespace-pre-wrap text-neutral-900 sm:text-lg dark:text-[#E4E4E7]">
                        {frontContent}
                      </p>
                    ) : (
                      <code className="inline-block max-w-full rounded-xl bg-neutral-900 px-4 py-2.5 font-mono text-base font-medium break-words whitespace-pre-wrap text-neutral-50 shadow-xs sm:text-lg dark:border dark:border-[#2C3240] dark:bg-[#111318] dark:text-emerald-300">
                        {frontContent}
                      </code>
                    )}
                  </div>

                  {!writtenStatus ? (
                    <form onSubmit={handleCheckWrittenAnswer} className="mt-4 space-y-3">
                      <input
                        ref={writeInputRef}
                        type="text"
                        value={writtenAnswer}
                        onChange={(e) => setWrittenAnswer(e.target.value)}
                        placeholder={t('flashcards.writePlaceholder')}
                        aria-label={backSideLabel}
                        className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={!writtenAnswer.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-45 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{t('flashcards.writeCheckBtn')}</span>
                        </button>
                      </div>
                    </form>
                  ) : writtenStatus === 'exact' ? (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                        <p className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{t('flashcards.writeExactTitle')}</span>
                        </p>
                        <p className="mt-1.5 text-sm font-medium break-words whitespace-pre-wrap text-neutral-900 dark:text-[#E4E4E7]">
                          {backContent}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleReviewAgain}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t('flashcards.reviewAgain')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleMastered}
                          autoFocus
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <span>{t('flashcards.writeContinueBtn')}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                        <p className="font-semibold">{t('flashcards.writeMismatchTitle')}</p>
                        <p className="mt-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                          {t('flashcards.writeYourAnswer')}{' '}
                          <span className="font-medium text-neutral-800 dark:text-[#E4E4E7]">
                            {writtenAnswer}
                          </span>
                        </p>
                        <p className="mt-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                          {t('flashcards.writeExpectedAnswer')}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold break-words whitespace-pre-wrap text-neutral-900 dark:text-[#E4E4E7]">
                          {backContent}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={handleReviewAgain}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                        >
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                          <span>{t('flashcards.writeWrongBtn')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleMastered}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>{t('flashcards.writeAlmostBtn')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Modo Voltear tarjetas 3D con swipe táctil */
                <div
                  className="flashcard-scene relative w-full touch-pan-y select-none"
                  onPointerDown={handleCardPointerDown}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={finishPointerGesture}
                  onPointerCancel={finishPointerGesture}
                  style={{
                    transform: swipeX
                      ? `translateX(${swipeX}px) rotate(${(swipeX * 0.03).toFixed(2)}deg)`
                      : undefined,
                    transition: isDragging
                      ? 'none'
                      : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {/* Indicadores sutiles de swipe izquierdo / derecho */}
                  {swipeRightOpacity > 0 && (
                    <div
                      className="pointer-events-none absolute inset-0 z-10 flex items-start justify-end rounded-2xl border-2 border-emerald-500/80 bg-emerald-500/10 p-4"
                      style={{ opacity: swipeRightOpacity }}
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t('flashcards.knowIt')}
                      </span>
                    </div>
                  )}

                  {swipeLeftOpacity > 0 && (
                    <div
                      className="pointer-events-none absolute inset-0 z-10 flex items-start justify-start rounded-2xl border-2 border-amber-500/80 bg-amber-500/10 p-4"
                      style={{ opacity: swipeLeftOpacity }}
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('flashcards.reviewAgain')}
                      </span>
                    </div>
                  )}

                  <button
                    key={`${currentCard.noteId}-${currentCard.id}-${roundTurn}`}
                    type="button"
                    onClick={handleCardClick}
                    aria-label={
                      isFlipped ? t('flashcards.unflipAria') : t('flashcards.flipAria')
                    }
                    className={`flashcard-inner block min-h-[230px] w-full cursor-pointer text-left focus:outline-none sm:min-h-[260px] ${
                      isFlipped ? 'is-flipped' : ''
                    }`}
                  >
                    {/* Anverso */}
                    <div className="flashcard-face absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border border-neutral-200 bg-[#fbfbfa] p-6 shadow-xs transition-colors hover:border-neutral-300 dark:border-[#2C3240] dark:bg-[#1E222B] dark:hover:border-[#3A4254]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-neutral-600 uppercase dark:bg-[#272D39] dark:text-neutral-300">
                          {frontSideLabel}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {currentStat && (
                            <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#272D39] dark:text-slate-300">
                              {t('flashcards.boxLabel', { box: currentStat.box })} ·{' '}
                              {t('flashcards.boxDays', {
                                days: LEITNER_INTERVALS[currentStat.box] || 1,
                              })}
                            </span>
                          )}
                          {currentStat && isCardDue(currentStat, today) && (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                              {t('flashcards.inReview')}
                            </span>
                          )}
                          {currentStat && isCardUpToDate(currentStat, today) && (
                            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              {t('flashcards.isMastered')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="my-auto py-4 text-center">
                        {isReversed ? (
                          <p className="text-base leading-relaxed font-medium break-words whitespace-pre-wrap text-neutral-900 sm:text-lg dark:text-[#E4E4E7]">
                            {frontContent}
                          </p>
                        ) : (
                          <code className="inline-block max-w-full rounded-xl bg-neutral-900 px-4 py-2.5 font-mono text-base font-medium break-words whitespace-pre-wrap text-neutral-50 shadow-xs sm:text-lg dark:border dark:border-[#2C3240] dark:bg-[#111318] dark:text-emerald-300">
                            {frontContent}
                          </code>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1 text-center text-[11px] text-neutral-400 dark:text-neutral-500">
                        <p>
                          {t('flashcards.flipHintPre')}{' '}
                          <kbd className="rounded border border-neutral-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-[#343B4B]">
                            {t('flashcards.keySpace')}
                          </kbd>{' '}
                          {t('flashcards.flipHintPost')}
                        </p>
                        <p className="text-[10px] sm:hidden">{t('flashcards.swipeHint')}</p>
                      </div>
                    </div>

                    {/* Reverso */}
                    <div className="flashcard-face flashcard-face-back absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#172420]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-800 uppercase dark:bg-emerald-950/80 dark:text-emerald-300">
                          {backSideLabel}
                        </span>
                        <span className="max-w-[55%] truncate font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                          {frontContent}
                        </span>
                      </div>

                      <div className="my-auto py-4 text-center">
                        {isReversed ? (
                          <code className="inline-block max-w-full rounded-xl bg-neutral-900 px-4 py-2.5 font-mono text-base font-medium break-words whitespace-pre-wrap text-neutral-50 shadow-xs sm:text-lg dark:border dark:border-[#2C3240] dark:bg-[#111318] dark:text-emerald-300">
                            {backContent}
                          </code>
                        ) : (
                          <p className="text-base leading-relaxed font-medium break-words whitespace-pre-wrap text-neutral-900 sm:text-lg dark:text-[#E4E4E7]">
                            {backContent}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1 text-center text-[11px] text-neutral-400 dark:text-neutral-500">
                        <p>
                          {t('flashcards.unflipHintPre')}{' '}
                          <kbd className="rounded border border-neutral-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-[#343B4B]">
                            {t('flashcards.keySpace')}
                          </kbd>{' '}
                          {t('flashcards.unflipHintPost')}
                        </p>
                        <p className="text-[10px] sm:hidden">{t('flashcards.swipeHint')}</p>
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Botones inferiores (en modo Voltear tarjetas) */}
        {currentCard && studyMode === 'flip' && (
          <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 bg-[#fbfbfa] px-4 py-3.5 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]">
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

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  Columns2,
  Download,
  Layers,
  ListChecks,
  Maximize2,
  Minimize2,
  Pencil,
  Zap,
} from 'lucide-react';
import MarkdownEditor from './MarkdownEditor';
import MarkdownPreview from './MarkdownPreview';
import { downloadMarkdownFile } from '../../utils/download';
import { parseFlashcardsFromContent } from '../../utils/parseFlashcards';
import { getExamQuestionsForNote } from '../../utils/generateAutoExam';
import {
  appendExtractedFlashcards,
  cleanOcrText,
  extractDefinitions,
} from '../../utils/autoStructure';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import { getCardStat, isCardDue } from '../../utils/srs';

export default function EditorView({
  note,
  strictFolderMode = false,
  focusMode = false,
  onToggleFocusMode,
  onChangeTitle,
  onChangeContent,
  onChangeDate,
  onOpenFlashcards,
  onOpenExam,
  onStudyCsvBlock,
  onQuickAddCard,
  onQuickAddQuestion,
  onManageCards,
}) {
  const { t, lang, formatDate } = useLanguage();

  // Modo lectura por defecto en todos los dispositivos
  const [viewMode, setViewMode] = useState('preview');
  const [convertToast, setConvertToast] = useState('');

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const handleResize = (e) => {
      if (e.matches) {
        setViewMode((prev) => (prev === 'split' ? 'preview' : prev));
      }
    };
    media.addEventListener('change', handleResize);
    return () => media.removeEventListener('change', handleResize);
  }, []);

  const previewScrollRef = useRef(null);
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
    setConvertToast('');
  }, [note?.id]);

  const handleEditorScroll = (e) => {
    if (viewMode !== 'split' || !previewScrollRef.current) return;
    const editorEl = e.target;
    const maxEditorScroll = editorEl.scrollHeight - editorEl.clientHeight;
    if (maxEditorScroll <= 0) return;

    const ratio = editorEl.scrollTop / maxEditorScroll;
    const previewEl = previewScrollRef.current;
    const maxPreviewScroll = previewEl.scrollHeight - previewEl.clientHeight;
    previewEl.scrollTop = ratio * maxPreviewScroll;
  };

  const formattedDate = note?.updated_at
    ? formatDate(note.updated_at, 'datetime')
    : null;

  const isReadOnly = viewMode === 'preview';

  const noteCards = useMemo(
    () => parseFlashcardsFromContent(note?.content || '', note),
    [note]
  );

  const pendingCardsCount = useMemo(() => {
    if (!noteCards.length) return 0;
    const today = toDateInputValue();
    const refDate = note?.updated_at ? String(note.updated_at).slice(0, 10) : today;
    const stats = note?.flashcard_stats || {};
    return noteCards.filter((card) =>
      isCardDue(getCardStat(stats, card, refDate, today), today)
    ).length;
  }, [noteCards, note]);

  const examInfo = useMemo(
    () => getExamQuestionsForNote(note, lang, { strict: strictFolderMode }),
    [note, lang, strictFolderMode]
  );
  const examQuestions = examInfo.questions;

  const noteDateValue =
    note?.note_date ||
    (note?.created_at ? String(note.created_at).slice(0, 10) : toDateInputValue());

  const formattedNoteDate = formatDate(noteDateValue, 'long');
  const examStats = note?.exam_stats;

  // Detecta si hay definiciones convertibles que aún no están como tarjetas
  const convertibleCount = useMemo(() => {
    const content = note?.content || '';
    if (!content) return 0;
    const defs = extractDefinitions(cleanOcrText(content));
    if (defs.length === 0) return 0;
    const existingFronts = new Set(noteCards.map((c) => c.front.toLowerCase()));
    return defs.filter((d) => !existingFronts.has(d.front.toLowerCase())).length;
  }, [note, noteCards]);

  const handleConvertDefinitions = () => {
    if (!note?.content) return;
    const { updatedContent, addedCount } = appendExtractedFlashcards(
      note.content,
      lang
    );
    if (addedCount > 0) {
      onChangeContent(updatedContent);
      setConvertToast(t('editor.convertedCardsToast', { count: addedCount }));
      setTimeout(() => setConvertToast(''), 3000);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-[#111318]">
      {/* Barra de herramientas limpia */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 bg-white px-4 py-2 sm:px-6 dark:border-[#262A35] dark:bg-[#181B22]">
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg bg-neutral-100 p-0.5 text-xs dark:bg-[#111318]">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                viewMode === 'preview'
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t('editor.modePreview')}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                viewMode === 'edit'
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('editor.modeEdit')}</span>
            </button>
          </div>

          {/* Icono secundario discreto solo en escritorio para vista doble */}
          <button
            type="button"
            onClick={() => setViewMode((prev) => (prev === 'split' ? 'preview' : 'split'))}
            title={t('editor.modeSplit')}
            aria-label={t('editor.modeSplit')}
            aria-pressed={viewMode === 'split'}
            className={`hidden rounded-lg p-1.5 transition-colors lg:inline-flex ${
              viewMode === 'split'
                ? 'bg-neutral-200 text-neutral-900 dark:bg-[#242936] dark:text-[#E4E4E7]'
                : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Acciones derechas */}
        <div className="flex flex-wrap items-center gap-2">
          {formattedDate && !focusMode && (
            <span className="hidden text-[11px] text-neutral-400 sm:inline dark:text-neutral-500">
              {t('editor.editedAt', { date: formattedDate })}
            </span>
          )}

          {convertToast && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              {convertToast}
            </span>
          )}

          {noteCards.length === 0 && !strictFolderMode && convertibleCount > 0 && (
            <button
              type="button"
              onClick={handleConvertDefinitions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{t('editor.convertDefsBtn')}</span>
            </button>
          )}

          {noteCards.length > 0 && onOpenFlashcards && (
            <button
              type="button"
              onClick={onOpenFlashcards}
              title={
                pendingCardsCount === 0
                  ? t('editor.flashcardsTitleDone')
                  : t('editor.flashcardsTitlePending', { count: pendingCardsCount })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{t('editor.flashcardsBtn', { count: noteCards.length })}</span>
              {pendingCardsCount < noteCards.length && (
                <span className="inline-flex items-center rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                  {pendingCardsCount === 0 ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    t('editor.flashcardsPending', { count: pendingCardsCount })
                  )}
                </span>
              )}
            </button>
          )}

          {onManageCards && (noteCards.length > 0 || viewMode !== 'preview') && (
            <button
              type="button"
              onClick={onManageCards}
              title={t('editor.manageCardsBtn')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t('editor.manageCardsBtn')}</span>
            </button>
          )}

          {examQuestions.length > 0 && onOpenExam && (
            <button
              type="button"
              onClick={onOpenExam}
              title={t('editor.examTitle', { count: examQuestions.length })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>{t('editor.examBtn', { count: examQuestions.length })}</span>
              {examStats?.bestScore !== undefined && examStats?.total > 0 && (
                <span className="rounded bg-blue-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                  {t('editor.examBest', {
                    best: examStats.bestScore,
                    total: examStats.total,
                  })}
                </span>
              )}
            </button>
          )}

          {!focusMode && (
            <button
              type="button"
              onClick={() => downloadMarkdownFile(note.title, note.content)}
              title={t('editor.downloadTitle')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('editor.download')}</span>
            </button>
          )}

          {onToggleFocusMode && (
            <button
              type="button"
              onClick={onToggleFocusMode}
              title={
                focusMode ? t('editor.focusExitTitle') : t('editor.focusEnterTitle')
              }
              aria-pressed={focusMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                focusMode
                  ? 'bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white'
                  : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]'
              }`}
            >
              {focusMode ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{t('editor.focusExit')}</span>
                  <kbd className="hidden rounded border border-white/25 px-1 py-0.5 font-mono text-[10px] opacity-80 sm:inline dark:border-[#111318]/25">
                    Esc
                  </kbd>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{t('editor.focusEnter')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Título editable y fecha del apunte */}
      <div className="shrink-0 border-b border-neutral-100 px-4 pt-5 pb-3 sm:px-8 dark:border-[#232732]">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${
            viewMode !== 'split' ? 'mx-auto max-w-3xl' : ''
          }`}
        >
          {isReadOnly ? (
            <h1 className="min-w-0 flex-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-zinc-100">
              {note.title || t('common.untitled')}
            </h1>
          ) : (
            <input
              ref={titleInputRef}
              id="note-title-input"
              name="noteTitle"
              type="text"
              value={note.title ?? ''}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder={t('editor.titlePlaceholder')}
              aria-label={t('editor.titleLabel')}
              className="min-w-[200px] flex-1 border-0 bg-transparent text-2xl font-bold tracking-tight text-neutral-900 placeholder-neutral-300 focus:outline-none sm:text-3xl dark:text-zinc-100 dark:placeholder-neutral-600"
            />
          )}

          <div className="flex shrink-0 items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
            {isReadOnly ? (
              <span>{formattedNoteDate}</span>
            ) : (
              <input
                id="note-date-input"
                name="noteDate"
                type="date"
                value={noteDateValue}
                onChange={(e) => onChangeDate?.(e.target.value)}
                aria-label={t('editor.dateLabel')}
                title={t('editor.dateLabel')}
                className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs text-neutral-700 transition-colors focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:focus:border-slate-500"
              />
            )}
          </div>
        </div>
      </div>

      {/* Área principal: Leer / Editar / Vista doble */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {viewMode === 'edit' && (
          <div className="h-full overflow-hidden px-4 pt-3 pb-16 sm:px-8 lg:pb-6">
            <div className="mx-auto h-full max-w-3xl">
              <MarkdownEditor
                value={note.content ?? ''}
                onChange={onChangeContent}
              />
            </div>
          </div>
        )}

        {viewMode === 'preview' && (
          <div
            ref={previewScrollRef}
            className="h-full overflow-y-auto px-4 py-6 sm:px-8"
          >
            <div className="pb-24 lg:pb-16">
              <MarkdownPreview
                content={note.content ?? ''}
                interactiveGames
                strictFolderMode={strictFolderMode}
                flashcardStats={note.flashcard_stats}
                examStats={note.exam_stats}
                noteUpdatedAt={note.updated_at}
                onOpenFlashcards={onOpenFlashcards}
                onOpenExam={onOpenExam}
                onStudyCsvBlock={onStudyCsvBlock}
                onQuickAddCard={onQuickAddCard}
                onQuickAddQuestion={onQuickAddQuestion}
                onManageCards={onManageCards}
              />
            </div>
          </div>
        )}

        {viewMode === 'split' && (
          <div className="grid h-full grid-cols-1 grid-rows-2 divide-y divide-neutral-200 lg:grid-cols-2 lg:grid-rows-1 lg:divide-x lg:divide-y-0 dark:divide-[#262A35]">
            <div className="min-h-0 overflow-hidden bg-[#fbfbfa] px-4 py-4 sm:px-6 dark:bg-[#151820]">
              <MarkdownEditor
                value={note.content ?? ''}
                onChange={onChangeContent}
                onScroll={handleEditorScroll}
              />
            </div>

            <div
              ref={previewScrollRef}
              className="min-h-0 overflow-y-auto px-5 py-5 sm:px-8"
            >
              <div className="pb-24 lg:pb-16">
                <MarkdownPreview
                  content={note.content ?? ''}
                  interactiveGames
                  strictFolderMode={strictFolderMode}
                  flashcardStats={note.flashcard_stats}
                  examStats={note.exam_stats}
                  noteUpdatedAt={note.updated_at}
                  onOpenFlashcards={onOpenFlashcards}
                  onOpenExam={onOpenExam}
                  onStudyCsvBlock={onStudyCsvBlock}
                  onQuickAddCard={onQuickAddCard}
                  onQuickAddQuestion={onQuickAddQuestion}
                  onManageCards={onManageCards}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

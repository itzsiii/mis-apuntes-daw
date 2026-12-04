import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  ClipboardCheck,
  Code2,
  Columns2,
  Download,
  FolderInput,
  FolderOpen,
  Globe,
  History,
  Layers,
  ListChecks,
  Maximize2,
  Minimize2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import MarkdownEditor from './MarkdownEditor';
import MarkdownPreview from './MarkdownPreview';
import WebPreviewPanel from './WebPreviewPanel';
import { downloadMarkdownFile } from '../../utils/download';
import { parseFlashcardsFromContent } from '../../utils/parseFlashcards';
import { getExamQuestionsForNote } from '../../utils/generateAutoExam';
import { extractWebPreview } from '../../utils/extractWebPreview';
import {
  appendExtractedFlashcards,
  cleanOcrText,
  extractDefinitions,
} from '../../utils/autoStructure';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import { getCardStat, isCardDue } from '../../utils/srs';

const WEB_PREVIEW_PREF_KEY = 'studynotes-web-preview-open';

function loadDesktopWebPreviewPref() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(WEB_PREVIEW_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

function saveDesktopWebPreviewPref(isOpen) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEB_PREVIEW_PREF_KEY, isOpen ? 'true' : 'false');
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export default function EditorView({
  note,
  folderPath = [],
  spaceType = 'study',
  strictFolderMode = false,
  focusMode = false,
  quickEditRequest = null,
  onToggleFocusMode,
  onAutoCollapseSidebar,
  onChangeTitle,
  onChangeContent,
  onChangeDate,
  onOpenFlashcards,
  onOpenExam,
  onStudyCsvBlock,
  onQuickAddCard,
  onQuickAddQuestion,
  onManageCards,
  onOpenHistory,
  onMoveNote,
  onDeleteNote,
}) {
  const { t, lang, formatDate } = useLanguage();

  // Modo lectura por defecto en todos los dispositivos
  const [baseViewMode, setBaseViewMode] = useState('preview');
  const [dismissedQuickToken, setDismissedQuickToken] = useState(null);
  const [convertToast, setConvertToast] = useState('');
  const [menuState, setMenuState] = useState(() => ({
    noteId: note?.id || null,
    open: false,
  }));
  const [rawToggle, setRawToggle] = useState(() => ({
    noteId: note?.id || null,
    value: false,
  }));

  const [isWideScreen, setIsWideScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [desktopPreviewOpen, setDesktopPreviewOpen] = useState(
    loadDesktopWebPreviewPref
  );
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const isQuickEditForced = Boolean(
    quickEditRequest?.token &&
      quickEditRequest.noteId === note?.id &&
      dismissedQuickToken !== quickEditRequest.token
  );
  const viewMode = isQuickEditForced ? 'edit' : baseViewMode;
  const setViewMode = (updater) => {
    if (quickEditRequest?.token && quickEditRequest.noteId === note?.id) {
      setDismissedQuickToken(quickEditRequest.token);
    }
    setBaseViewMode((prev) => {
      const current = isQuickEditForced ? 'edit' : prev;
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const menuOpen = menuState.noteId === note?.id ? menuState.open : false;
  const setMenuOpen = (updater) => {
    setMenuState((prev) => {
      const currentOpen = prev.noteId === note?.id ? prev.open : false;
      const nextOpen = typeof updater === 'function' ? updater(currentOpen) : updater;
      return { noteId: note?.id || null, open: nextOpen };
    });
  };
  const showRaw = rawToggle.noteId === note?.id ? rawToggle.value : false;

  useEffect(() => {
    const mobileMedia = window.matchMedia('(max-width: 1023px)');
    const handleMobileChange = (e) => {
      if (e.matches) {
        setBaseViewMode((prev) => (prev === 'split' ? 'preview' : prev));
      }
    };
    mobileMedia.addEventListener('change', handleMobileChange);

    const wideMedia = window.matchMedia('(min-width: 1280px)');
    const handleWideChange = (e) => {
      setIsWideScreen(e.matches);
    };
    wideMedia.addEventListener('change', handleWideChange);

    return () => {
      mobileMedia.removeEventListener('change', handleMobileChange);
      wideMedia.removeEventListener('change', handleWideChange);
    };
  }, []);

  const previewScrollRef = useRef(null);
  const titleInputRef = useRef(null);
  const menuRef = useRef(null);
  const focusedQuickTokenRef = useRef(null);

  useEffect(() => {
    if (
      quickEditRequest?.token &&
      quickEditRequest.noteId === note?.id &&
      focusedQuickTokenRef.current !== quickEditRequest.token
    ) {
      focusedQuickTokenRef.current = quickEditRequest.token;
      const frame = window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [quickEditRequest?.token, quickEditRequest?.noteId, note?.id]);

  useEffect(() => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
    setConvertToast('');
  }, [note?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeMenu = () => setMenuState((prev) => ({ ...prev, open: false }));
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        closeMenu();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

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

  const isStudySpace = spaceType !== 'general';
  const effectiveStrictMode = strictFolderMode || !isStudySpace;

  const examInfo = useMemo(
    () => getExamQuestionsForNote(note, lang, { strict: effectiveStrictMode }),
    [note, lang, effectiveStrictMode]
  );
  const examQuestions = examInfo.questions;

  const rawNoteContent = note?.content || '';
  const webPreviewData = useMemo(
    () => extractWebPreview(rawNoteContent),
    [rawNoteContent]
  );
  const hasWebPreview = webPreviewData.hasPreview;
  const isDockedWebPreviewOpen =
    hasWebPreview && isWideScreen && desktopPreviewOpen;
  const isWebPreviewVisible = hasWebPreview
    ? isWideScreen
      ? desktopPreviewOpen
      : mobilePreviewOpen
    : false;

  // En pantallas < 1536px con vista previa acoplada, colapsar automáticamente la barra lateral para dar aire
  const prevDockedOpenRef = useRef(false);
  const isDockedOpenRef = useRef(isDockedWebPreviewOpen);
  useEffect(() => {
    isDockedOpenRef.current = isDockedWebPreviewOpen;
    const wasDocked = prevDockedOpenRef.current;
    prevDockedOpenRef.current = isDockedWebPreviewOpen;
    if (
      !wasDocked &&
      isDockedWebPreviewOpen &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 1280 &&
      window.innerWidth < 1536
    ) {
      onAutoCollapseSidebar?.();
    }
  }, [isDockedWebPreviewOpen, onAutoCollapseSidebar]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediumWideMedia = window.matchMedia(
      '(min-width: 1280px) and (max-width: 1535px)'
    );
    const handleCrossMedium = (e) => {
      if (e.matches && isDockedOpenRef.current) {
        onAutoCollapseSidebar?.();
      }
    };
    mediumWideMedia.addEventListener('change', handleCrossMedium);
    return () => mediumWideMedia.removeEventListener('change', handleCrossMedium);
  }, [onAutoCollapseSidebar]);

  const handleToggleWebPreview = () => {
    if (!hasWebPreview) return;
    if (isWideScreen) {
      setDesktopPreviewOpen((prev) => {
        const next = !prev;
        saveDesktopWebPreviewPref(next);
        return next;
      });
    } else {
      setMobilePreviewOpen((prev) => !prev);
    }
  };

  const handleCloseWebPreview = () => {
    if (isWideScreen) {
      setDesktopPreviewOpen(false);
      saveDesktopWebPreviewPref(false);
    } else {
      setMobilePreviewOpen(false);
    }
  };

  const hasDetectedGames = noteCards.length > 0 || examQuestions.length > 0;

  const noteDateInputValue = note?.note_date ?? '';
  const formattedNoteDate = note?.note_date
    ? formatDate(note.note_date, 'long')
    : note?.created_at
      ? formatDate(String(note.created_at).slice(0, 10), 'long')
      : '—';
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

  const handleToggleRaw = () => {
    const nextVal = !showRaw;
    setRawToggle({ noteId: note?.id || null, value: nextVal });
    if (nextVal && viewMode === 'edit') {
      setViewMode('preview');
    }
    setMenuOpen(false);
  };

  const menuItemClass =
    'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-neutral-700 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-[#222733]';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-[#111318]">
      {/* Barra de herramientas despejada: acciones primarias + menú secundario */}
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

        {/* Acciones primarias derechas + menú ⋮ */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {convertToast && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              {convertToast}
            </span>
          )}

          {hasWebPreview && (
            <button
              type="button"
              onClick={handleToggleWebPreview}
              title={t('editor.webPreviewTitle')}
              aria-pressed={isWebPreviewVisible}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                isWebPreviewVisible
                  ? 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-700/70 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/75'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('editor.webPreviewBtn')}</span>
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

          {/* Menú desplegable ⋮ con acciones secundarias */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              title={t('editor.moreActions')}
              aria-label={t('editor.moreActions')}
              aria-expanded={menuOpen}
              className="rounded-lg border border-neutral-200 bg-white p-1.5 text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-[#2E3442] dark:bg-[#111318] dark:text-neutral-300 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-30 mt-1.5 w-60 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl dark:border-[#2E3442] dark:bg-[#181B22]">
                {onQuickAddCard && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onQuickAddCard();
                    }}
                    className={menuItemClass}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('preview.addCardBtn')}</span>
                  </button>
                )}

                {onQuickAddQuestion && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onQuickAddQuestion();
                    }}
                    className={menuItemClass}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span>{t('preview.addQuestionBtn')}</span>
                  </button>
                )}

                {onManageCards && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onManageCards();
                    }}
                    className={menuItemClass}
                  >
                    <ListChecks className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span>{t('editor.manageCardsBtn')}</span>
                  </button>
                )}

                {isStudySpace && noteCards.length === 0 && !strictFolderMode && convertibleCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleConvertDefinitions();
                    }}
                    className={menuItemClass}
                  >
                    <Zap className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>{t('editor.convertDefsBtn')}</span>
                  </button>
                )}

                {hasDetectedGames && (
                  <button
                    type="button"
                    onClick={handleToggleRaw}
                    className={menuItemClass}
                  >
                    <Code2 className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span>
                      {showRaw ? t('preview.hideRaw') : t('preview.showRaw')}
                    </span>
                  </button>
                )}

                {onOpenHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenHistory();
                    }}
                    className={menuItemClass}
                  >
                    <History className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span>{t('editor.historyBtn')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    downloadMarkdownFile(note.title, note.content);
                  }}
                  className={menuItemClass}
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  <span>{t('editor.download')}</span>
                </button>

                {(onMoveNote || onDeleteNote) && (
                  <div className="my-1 border-t border-neutral-100 dark:border-[#262A35]" />
                )}

                {onMoveNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onMoveNote(note);
                    }}
                    className={menuItemClass}
                  >
                    <FolderInput className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span>{t('editor.moveNoteBtn')}</span>
                  </button>
                )}

                {onDeleteNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDeleteNote(note);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{t('editor.trashNoteBtn')}</span>
                  </button>
                )}

                {formattedDate && (
                  <p className="mt-1 border-t border-neutral-100 px-2.5 pt-1.5 pb-0.5 text-[10px] text-neutral-400 dark:border-[#262A35] dark:text-neutral-500">
                    {t('editor.editedAt', { date: formattedDate })}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contenedor dividido en >= 1280px cuando la vista previa web está abierta (55% apunte / 45% visor) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`flex min-w-0 flex-col overflow-hidden ${
            isDockedWebPreviewOpen ? 'w-full xl:w-[55%]' : 'flex-1'
          }`}
        >
          {/* Fila fina de metadatos (migas de pan + fecha) y título compacto */}
          <div className="shrink-0 border-b border-neutral-100 px-4 pt-3.5 pb-3 sm:px-8 dark:border-[#232732]">
            <div
              className={`mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 ${
                viewMode !== 'split' ? 'mx-auto max-w-3xl' : ''
              }`}
            >
              {folderPath.length > 0 ? (
                <nav
                  aria-label="Breadcrumb"
                  className="flex min-w-0 flex-wrap items-center gap-1"
                >
                  <FolderOpen className="mr-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  {folderPath.map((seg, idx) => (
                    <span key={seg.id} className="inline-flex items-center gap-1">
                      {idx > 0 && (
                        <ChevronRight className="h-3 w-3 shrink-0 text-neutral-300 dark:text-neutral-600" />
                      )}
                      <span className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-medium text-neutral-600 dark:text-neutral-300">
                        {seg.icon && <span aria-hidden="true">{seg.icon}</span>}
                        <span>{seg.name}</span>
                      </span>
                    </span>
                  ))}
                </nav>
              ) : (
                <span />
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
                    value={noteDateInputValue}
                    onChange={(e) => onChangeDate?.(e.target.value)}
                    aria-label={t('editor.dateLabel')}
                    title={t('editor.dateLabel')}
                    className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-xs text-neutral-700 transition-colors focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:focus:border-slate-500"
                  />
                )}
              </div>
            </div>

            <div className={viewMode !== 'split' ? 'mx-auto max-w-3xl' : ''}>
              {isReadOnly ? (
                <h1 className="w-full text-2xl font-bold leading-tight tracking-tight text-neutral-900 dark:text-zinc-100">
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
                  className="w-full border-0 bg-transparent text-2xl font-bold leading-tight tracking-tight text-neutral-900 placeholder-neutral-300 focus:outline-none dark:text-zinc-100 dark:placeholder-neutral-600"
                />
              )}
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
                    strictFolderMode={effectiveStrictMode}
                    showEmptyStudyActions={isStudySpace}
                    showRaw={showRaw}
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
                      strictFolderMode={effectiveStrictMode}
                      showEmptyStudyActions={isStudySpace}
                      showRaw={showRaw}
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

        {/* Panel lateral derecho de vista previa web en pantallas >= 1280px */}
        {isDockedWebPreviewOpen && (
          <div className="hidden xl:flex xl:w-[45%] xl:shrink-0 xl:flex-col xl:border-l xl:border-neutral-200 dark:xl:border-[#262A35]">
            <WebPreviewPanel
              noteId={note.id}
              content={note.content ?? ''}
              onClose={handleCloseWebPreview}
            />
          </div>
        )}
      </div>

      {/* Modal de vista previa web para pantallas < 1280px */}
      {!isWideScreen && hasWebPreview && mobilePreviewOpen && (
        <WebPreviewPanel
          isModal
          noteId={note.id}
          content={note.content ?? ''}
          onClose={() => setMobilePreviewOpen(false)}
        />
      )}
    </div>
  );
}

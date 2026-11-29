import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Plus, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useFolders } from '../hooks/useFolders';
import { useNotes } from '../hooks/useNotes';
import { useAutoSave } from '../hooks/useAutoSave';
import AppLayout from '../components/layout/AppLayout';
import EditorView from '../components/editor/EditorView';
import TodayReviewView from '../components/dashboard/TodayReviewView';
import ConfirmModal from '../components/ui/ConfirmModal';
import FlashcardModal from '../components/flashcards/FlashcardModal';
import AddFlashcardModal from '../components/flashcards/AddFlashcardModal';
import ManageFlashcardsModal from '../components/flashcards/ManageFlashcardsModal';
import ExamSimulatorModal from '../components/exam/ExamSimulatorModal';
import AddExamQuestionModal from '../components/exam/AddExamQuestionModal';
import OnboardingModal from '../components/onboarding/OnboardingModal';
import ScanNotesModal from '../components/scan/ScanNotesModal';
import {
  appendCardToCsvContent,
  extractCsvBlocks,
  parseFlashcardsFromContent,
  parseFlashcardsFromCsv,
  replaceCsvCardsInContent,
} from '../utils/parseFlashcards';
import { appendExamQuestionToContent, mergeExamStats } from '../utils/parseExam';
import {
  getExamQuestionsForNote,
  getExamQuestionsForNotes,
} from '../utils/generateAutoExam';
import { getDawTemplate } from '../utils/seedData';
import { toDateInputValue } from '../utils/dates';
import {
  loadFolderStrictPrefs,
  saveFolderStrictPrefs,
} from '../utils/studyCounts';
import {
  buildTodayReviewSummary,
  computeNextCardStat,
  loadStudyDays,
  normalizeNoteStatsMap,
  recordStudyDay,
} from '../utils/srs';

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const { t, lang } = useLanguage();

  const [activeNoteId, setActiveNoteId] = useState(null);
  const activeNoteIdRef = useRef(activeNoteId);
  useEffect(() => {
    activeNoteIdRef.current = activeNoteId;
  }, [activeNoteId]);

  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [strictPrefs, setStrictPrefs] = useState(loadFolderStrictPrefs);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [focusMode, setFocusMode] = useState(false);
  const [creatingFolderRequest, setCreatingFolderRequest] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [flashcardSession, setFlashcardSession] = useState(null);
  const [examSession, setExamSession] = useState(null);
  const [scanModalState, setScanModalState] = useState(null);
  const [quickAddCardOpen, setQuickAddCardOpen] = useState(false);
  const [manageCardsOpen, setManageCardsOpen] = useState(false);
  const [quickAddQuestionOpen, setQuickAddQuestionOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  const userId = user?.id || null;
  const [studyActivity, setStudyActivity] = useState(() => ({
    userId,
    days: loadStudyDays(userId),
  }));

  const studyDays = useMemo(
    () =>
      studyActivity.userId === userId
        ? studyActivity.days
        : loadStudyDays(userId),
    [studyActivity, userId]
  );

  const trackStudyActivity = useCallback(() => {
    if (!userId) return;
    const nextDays = recordStudyDay(userId);
    setStudyActivity({ userId, days: nextDays });
  }, [userId]);

  const {
    notes,
    loading: loadingNotes,
    error: notesError,
    createNote,
    renameNote,
    deleteNote,
    removeNotesByFolder,
    patchLocalNote,
    updateFlashcardStats,
    updateExamStats,
    updateNoteContentNow,
  } = useNotes(user, activeNoteIdRef);

  const {
    folders,
    loading: loadingFolders,
    error: foldersError,
    createFolder,
    createFolders,
    renameFolder,
    deleteFolder,
  } = useFolders(user);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  const activeNoteRef = useRef(activeNote);
  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  const activeFolder = useMemo(
    () =>
      activeNote ? folders.find((f) => f.id === activeNote.folder_id) || null : null,
    [folders, activeNote]
  );

  const effectiveFocusMode = Boolean(activeNote && focusMode);
  const showOnboarding =
    !loadingFolders && !foldersError && folders.length === 0;

  // Expandir la primera carpeta en la barra lateral sin forzar apertura de una nota
  useEffect(() => {
    if (!loadingFolders && folders.length > 0 && expandedFolders.size === 0) {
      setExpandedFolders(new Set([folders[0].id]));
    }
  }, [loadingFolders, folders, expandedFolders.size]);

  // Atajos globales del Modo Enfoque: Ctrl+Shift+F (alternar) y Esc (salir)
  useEffect(() => {
    const hasOpenModal = Boolean(
      confirmState ||
        flashcardSession ||
        examSession ||
        scanModalState ||
        quickAddCardOpen ||
        manageCardsOpen ||
        quickAddQuestionOpen ||
        showOnboarding
    );

    const handleKeyDown = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'f'
      ) {
        if (!activeNoteRef.current || hasOpenModal) return;
        e.preventDefault();
        setFocusMode((prev) => !prev);
        return;
      }

      if (e.key === 'Escape' && effectiveFocusMode && !hasOpenModal) {
        e.preventDefault();
        setFocusMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    effectiveFocusMode,
    confirmState,
    flashcardSession,
    examSession,
    scanModalState,
    quickAddCardOpen,
    manageCardsOpen,
    quickAddQuestionOpen,
    showOnboarding,
  ]);

  // Actualizar título de la pestaña del navegador
  useEffect(() => {
    if (activeNote) {
      document.title = `${activeNote.title || t('common.untitled')} · ${t('app.name')}`;
    } else {
      document.title = `${t('sidebar.today')} · ${t('app.name')}`;
    }
    return () => {
      document.title = t('app.name');
    };
  }, [activeNote, t]);

  const handleAutoSaved = useCallback(
    (saved) => {
      if (saved?.id) {
        patchLocalNote(saved.id, { updated_at: saved.updated_at });
      }
    },
    [patchLocalNote]
  );

  const { saveStatus, scheduleSave, flushPending } = useAutoSave({
    note: activeNote,
    onSaved: handleAutoSaved,
    defaultTitle: t('common.untitled'),
    delay: 1000,
  });

  const handleToggleExpand = useCallback((folderId) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  }, []);

  const handleSelectNote = useCallback((note) => {
    if (!note) return;
    setActiveNoteId(note.id);
    setExpandedFolders((prev) => {
      if (prev.has(note.folder_id)) return prev;
      const next = new Set(prev);
      next.add(note.folder_id);
      return next;
    });
  }, []);

  const handleSelectToday = useCallback(() => {
    flushPending();
    setFocusMode(false);
    setActiveNoteId(null);
  }, [flushPending]);

  const handleCreateFolder = async (name, icon = '📁') => {
    setActionError('');
    try {
      const created = await createFolder(name, icon);
      if (created) {
        setExpandedFolders((prev) => new Set(prev).add(created.id));
      }
      return created;
    } catch (err) {
      setActionError(err.message || t('errors.createFolder'));
      throw err;
    }
  };

  const handleRenameFolder = async (folderId, newName) => {
    setActionError('');
    try {
      await renameFolder(folderId, newName);
    } catch (err) {
      setActionError(err.message || t('errors.renameFolder'));
      throw err;
    }
  };

  const handleRequestDeleteFolder = (folder) => {
    setConfirmState({
      type: 'folder',
      item: folder,
      title: t('confirm.deleteFolderTitle', { name: folder.name }),
      message: t('confirm.deleteFolderMessage'),
    });
  };

  const handleCreateNote = async (folderId) => {
    setActionError('');
    try {
      const targetFolderId = folderId || folders[0]?.id;
      if (!targetFolderId) return;

      flushPending();
      const created = await createNote(targetFolderId, t('note.newDefault'));
      if (created) {
        setExpandedFolders((prev) => new Set(prev).add(targetFolderId));
        setFocusMode(false);
        setActiveNoteId(created.id);
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    } catch (err) {
      setActionError(err.message || t('errors.createNote'));
    }
  };

  const handleRenameNote = async (noteId, newTitle) => {
    setActionError('');
    try {
      await renameNote(noteId, newTitle, t('common.untitled'));
    } catch (err) {
      setActionError(err.message || t('errors.renameNote'));
      throw err;
    }
  };

  const handleRequestDeleteNote = (note) => {
    setConfirmState({
      type: 'note',
      item: note,
      title: t('confirm.deleteNoteTitle', {
        name: note.title || t('common.untitled'),
      }),
      message: t('confirm.deleteNoteMessage'),
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmState) return;
    const { type, item } = confirmState;
    setConfirmState(null);
    setActionError('');

    try {
      if (type === 'folder') {
        await deleteFolder(item.id);
        removeNotesByFolder(item.id);
        if (activeNote?.folder_id === item.id) {
          setFocusMode(false);
          setActiveNoteId(null);
        }
      } else if (type === 'note') {
        await deleteNote(item.id);
        if (activeNoteId === item.id) {
          setFocusMode(false);
          setActiveNoteId(null);
        }
      }
    } catch (err) {
      setActionError(err.message || t('errors.delete'));
    }
  };

  const handleChangeTitle = useCallback(
    (nextTitle) => {
      const current = activeNoteRef.current;
      if (!current) return;
      activeNoteRef.current = { ...current, title: nextTitle };
      patchLocalNote(current.id, { title: nextTitle });
      scheduleSave(current.id, { title: nextTitle });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleChangeContent = useCallback(
    (nextContent) => {
      const current = activeNoteRef.current;
      if (!current) return;
      activeNoteRef.current = { ...current, content: nextContent };
      patchLocalNote(current.id, { content: nextContent });
      scheduleSave(current.id, { content: nextContent });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleChangeDate = useCallback(
    (nextDate) => {
      const current = activeNoteRef.current;
      if (!current) return;
      activeNoteRef.current = { ...current, note_date: nextDate };
      patchLocalNote(current.id, { note_date: nextDate });
      scheduleSave(current.id, { note_date: nextDate });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleSignOut = async () => {
    flushPending();
    await signOut();
  };

  // --- Onboarding ---
  const handleToggleStrictMode = useCallback((folderId) => {
    setStrictPrefs((prev) => {
      const next = { ...prev, [folderId]: !prev[folderId] };
      saveFolderStrictPrefs(next);
      return next;
    });
  }, []);

  const handleOnboardingDaw = async () => {
    const template = getDawTemplate(lang);
    const createdFolders = await createFolders(template.folders);
    if (createdFolders.length > 0) {
      setStrictPrefs((prev) => {
        const next = { ...prev };
        for (const f of createdFolders) {
          next[f.id] = true;
        }
        saveFolderStrictPrefs(next);
        return next;
      });
      const firstFolder = createdFolders[0];
      const welcome = await createNote(firstFolder.id, template.welcome.title, {
        content: template.welcome.content,
      });
      setExpandedFolders(new Set([firstFolder.id]));
      if (welcome) setActiveNoteId(welcome.id);
    }
  };

  const handleOnboardingCustom = async (items) => {
    const created = await createFolders(items);
    if (created.length > 0) {
      setExpandedFolders(new Set([created[0].id]));
    }
  };

  const handleOnboardingBlank = async () => {
    const created = await createFolder(t('onboarding.blankFolderName'), '📁');
    if (created) {
      setExpandedFolders(new Set([created.id]));
    }
  };

  // --- Flashcards y Repetición Espaciada ---
  const statsByNoteId = useMemo(() => {
    const map = {};
    for (const n of notes) {
      map[n.id] = n.flashcard_stats || {};
    }
    return map;
  }, [notes]);

  const noteRefDatesById = useMemo(() => {
    const map = {};
    const today = toDateInputValue();
    for (const n of notes) {
      map[n.id] = n.updated_at ? String(n.updated_at).slice(0, 10) : today;
    }
    return map;
  }, [notes]);

  const todaySummary = useMemo(
    () => buildTodayReviewSummary(folders, notes),
    [folders, notes]
  );

  const targetNotesForAdd = useMemo(() => {
    if (!flashcardSession) return [];
    if (flashcardSession.mode === 'today') return [];
    if (flashcardSession.mode === 'folder') {
      return notes.filter((n) => n.folder_id === flashcardSession.folderId);
    }
    return notes.filter((n) => n.id === flashcardSession.noteId);
  }, [flashcardSession, notes]);

  const handleOpenNoteFlashcards = useCallback(() => {
    const current = activeNoteRef.current;
    if (!current) return;
    setFlashcardSession({
      sessionKey: `note-${current.id}-${Date.now()}`,
      mode: 'note',
      noteId: current.id,
      title: t('flashcards.noteTitle', {
        title: current.title || t('common.untitled'),
      }),
      initialCards: parseFlashcardsFromContent(current.content || '', current),
      targetBlockRef: null,
    });
  }, [t]);

  const handleStudyCsvBlock = useCallback(
    (csvText) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const blocks = extractCsvBlocks(current.content || '');
      const normalized = (csvText || '').replace(/\r\n/g, '\n').trim();
      const matchedIdx = blocks.findIndex(
        (b) => b.body.replace(/\r\n/g, '\n').trim() === normalized
      );
      const blockCards = parseFlashcardsFromCsv(csvText).map((c) => ({
        ...c,
        noteId: current.id,
        noteTitle: current.title || t('common.untitled'),
      }));

      setFlashcardSession({
        sessionKey: `csv-${current.id}-${Date.now()}`,
        mode: 'csv',
        noteId: current.id,
        title: t('flashcards.deckTitle', {
          title: current.title || t('common.untitled'),
        }),
        initialCards: blockCards,
        targetBlockRef: matchedIdx >= 0 ? matchedIdx : csvText,
      });
    },
    [t]
  );

  const handleStudyFolderFlashcards = useCallback(
    (folder) => {
      if (!folder) return;
      const folderNotes = notes.filter((n) => n.folder_id === folder.id);
      const allCards = folderNotes.flatMap((n) =>
        parseFlashcardsFromContent(n.content || '', n)
      );
      const folderLabel = `${folder.icon ? `${folder.icon} ` : ''}${folder.name}`;
      setFlashcardSession({
        sessionKey: `folder-${folder.id}-${Date.now()}`,
        mode: 'folder',
        folderId: folder.id,
        title: t('flashcards.folderTitle', { name: folderLabel }),
        initialCards: allCards,
        targetBlockRef: null,
      });
    },
    [notes, t]
  );

  const handleStartTodayReview = useCallback(() => {
    if (todaySummary.dueCards.length === 0) return;
    setFlashcardSession({
      sessionKey: `today-${Date.now()}`,
      mode: 'today',
      title: t('today.flashcardsTitle'),
      initialCards: todaySummary.dueCards,
      targetBlockRef: null,
    });
  }, [todaySummary.dueCards, t]);

  const handleReviewAllTodayCards = useCallback(() => {
    const allCards = todaySummary.folderSummaries.flatMap((f) => f.allCards);
    if (allCards.length === 0) return;
    setFlashcardSession({
      sessionKey: `today-all-${Date.now()}`,
      mode: 'today',
      title: t('today.flashcardsTitle'),
      initialCards: allCards,
      targetBlockRef: null,
    });
  }, [todaySummary.folderSummaries, t]);

  const handleMarkFlashcard = useCallback(
    async (noteId, cardOrId, outcome) => {
      trackStudyActivity();
      const card =
        typeof cardOrId === 'object' && cardOrId !== null
          ? cardOrId
          : { id: cardOrId };

      const today = toDateInputValue();
      const refDate = noteRefDatesById[noteId] || today;

      try {
        await updateFlashcardStats(noteId, (prev) => {
          const normalizedPrev = normalizeNoteStatsMap(prev, refDate, today);
          const currentEntry =
            normalizedPrev[card.id] !== undefined
              ? normalizedPrev[card.id]
              : card.legacyId
                ? normalizedPrev[card.legacyId]
                : null;
          const nextEntry = computeNextCardStat(
            currentEntry,
            outcome,
            today,
            refDate
          );
          const nextStats = {
            ...normalizedPrev,
            [card.id]: nextEntry,
          };
          if (card.legacyId && card.legacyId !== card.id) {
            delete nextStats[card.legacyId];
          }
          return nextStats;
        });
      } catch (err) {
        setActionError(err.message || t('errors.flashcardSave'));
      }
    },
    [updateFlashcardStats, noteRefDatesById, trackStudyActivity, t]
  );

  const handleResetFlashcards = useCallback(
    async (cardsToReset) => {
      const grouped = new Map();
      for (const c of cardsToReset) {
        if (!c.noteId) continue;
        if (!grouped.has(c.noteId)) grouped.set(c.noteId, []);
        grouped.get(c.noteId).push(c);
      }

      try {
        await Promise.all(
          Array.from(grouped.entries()).map(([noteId, cardList]) =>
            updateFlashcardStats(noteId, (prev) => {
              const next = { ...prev };
              for (const c of cardList) {
                delete next[c.id];
                if (c.legacyId) delete next[c.legacyId];
              }
              return next;
            })
          )
        );
      } catch (err) {
        setActionError(err.message || t('errors.flashcardReset'));
      }
    },
    [updateFlashcardStats, t]
  );

  const handleAddFlashcard = useCallback(
    async (targetNoteId, front, back, targetBlockRef, headerLine) => {
      const targetNote = notes.find((n) => n.id === targetNoteId);
      if (!targetNote) return null;

      const updatedContent = appendCardToCsvContent(
        targetNote.content || '',
        front,
        back,
        targetBlockRef,
        headerLine
      );

      if (targetNote.id === activeNoteRef.current?.id) {
        handleChangeContent(updatedContent);
      } else {
        await updateNoteContentNow(targetNote.id, updatedContent);
      }

      const updatedCards = parseFlashcardsFromContent(updatedContent, targetNote);
      const matching = updatedCards.filter(
        (c) => c.front === front.trim() && c.back === back.trim()
      );
      return matching[matching.length - 1] || updatedCards[updatedCards.length - 1] || null;
    },
    [notes, handleChangeContent, updateNoteContentNow]
  );

  // --- Simulador de Examen ---
  const handleOpenNoteExam = useCallback(() => {
    const current = activeNoteRef.current;
    if (!current) return;
    const isStrict = Boolean(strictPrefs?.[current.folder_id]);
    const { questions } = getExamQuestionsForNote(current, lang, {
      strict: isStrict,
    });
    setExamSession({
      sessionKey: `exam-note-${current.id}-${Date.now()}`,
      mode: 'note',
      noteId: current.id,
      title: t('exam.noteTitle', { title: current.title || t('common.untitled') }),
      questions,
    });
  }, [t, lang, strictPrefs]);

  const handleStartFolderExam = useCallback(
    (folder) => {
      if (!folder) return;
      const folderNotes = notes.filter((n) => n.folder_id === folder.id);
      const isStrict = Boolean(strictPrefs?.[folder.id]);
      const allQuestions = getExamQuestionsForNotes(folderNotes, lang, {
        strict: isStrict,
      });
      const folderLabel = `${folder.icon ? `${folder.icon} ` : ''}${folder.name}`;
      setExamSession({
        sessionKey: `exam-folder-${folder.id}-${Date.now()}`,
        mode: 'folder',
        folderId: folder.id,
        title: t('exam.folderTitle', { name: folderLabel }),
        questions: allQuestions,
      });
    },
    [notes, t, lang, strictPrefs]
  );

  const handleQuickAddCard = useCallback(
    async (front, back) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const updatedContent = appendCardToCsvContent(
        current.content || '',
        front,
        back,
        null,
        t('flashcards.csvHeader')
      );
      handleChangeContent(updatedContent);
    },
    [handleChangeContent, t]
  );

  const activeNoteCards = useMemo(
    () =>
      activeNote ? parseFlashcardsFromContent(activeNote.content || '', activeNote) : [],
    [activeNote]
  );

  const handleSaveManagedCards = useCallback(
    (updatedCards) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const updatedContent = replaceCsvCardsInContent(
        current.content || '',
        updatedCards,
        t('flashcards.csvHeader')
      );
      handleChangeContent(updatedContent);
    },
    [handleChangeContent, t]
  );

  const handleMarkQuestionDoubt = useCallback(
    (question) => {
      if (!question?.isAuto || !question?.noteId || !question?.cardId) return;
      handleMarkFlashcard(
        question.noteId,
        { id: question.cardId, legacyId: question.cardLegacyId },
        'review'
      );
    },
    [handleMarkFlashcard]
  );

  const handleQuickAddExamQuestion = useCallback(
    async (questionData) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const updatedContent = appendExamQuestionToContent(
        current.content || '',
        questionData,
        lang
      );
      handleChangeContent(updatedContent);
    },
    [handleChangeContent, lang]
  );

  const handleCompleteExamAttempt = useCallback(
    async (correct, total) => {
      trackStudyActivity();
      if (!examSession || examSession.mode !== 'note' || !examSession.noteId) return;
      try {
        await updateExamStats(examSession.noteId, (prev) =>
          mergeExamStats(prev, correct, total)
        );
      } catch (err) {
        setActionError(err.message || t('errors.examSave'));
      }
    },
    [examSession, updateExamStats, trackStudyActivity, t]
  );

  // --- Escáner / Pegar apuntes ---
  const handleOpenScanModal = useCallback((defaultFolderId) => {
    setScanModalState({
      key: `scan-${Date.now()}`,
      defaultFolderId: defaultFolderId || null,
    });
  }, []);

  const handleSaveScannedNote = useCallback(
    async ({ folderId, title, content, noteDate }) => {
      flushPending();
      const created = await createNote(folderId, title, { content, noteDate });
      if (created) {
        setExpandedFolders((prev) => new Set(prev).add(folderId));
        setFocusMode(false);
        setActiveNoteId(created.id);
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    },
    [createNote, flushPending]
  );

  const handleOpenFirstFolderNote = useCallback(
    (folderId) => {
      setExpandedFolders((prev) => new Set(prev).add(folderId));
      const firstNote = notes.find((n) => n.folder_id === folderId);
      if (firstNote) {
        setActiveNoteId(firstNote.id);
      } else {
        setSidebarOpen(true);
      }
    },
    [notes]
  );

  const displayedError =
    actionError ||
    (foldersError ? foldersError.message || t('errors.loadFolders') : '') ||
    (notesError ? notesError.message || t('errors.loadNotes') : '');

  const examBestStats =
    examSession?.mode === 'note'
      ? notes.find((n) => n.id === examSession.noteId)?.exam_stats || null
      : null;

  return (
    <>
      <AppLayout
        sidebarOpen={sidebarOpen}
        onSidebarOpenChange={setSidebarOpen}
        focusMode={effectiveFocusMode}
        sidebarProps={{
          userEmail: user?.email,
          onSignOut: handleSignOut,
          folders,
          notes,
          loading: loadingFolders || loadingNotes,
          expandedFolders,
          activeNoteId: activeNote?.id,
          strictPrefs,
          onToggleStrictMode: handleToggleStrictMode,
          isTodayView: !activeNote,
          todayDueCount: todaySummary.dueCount,
          onSelectToday: handleSelectToday,
          onToggleExpand: handleToggleExpand,
          onSelectNote: handleSelectNote,
          onCreateFolder: handleCreateFolder,
          onRenameFolder: handleRenameFolder,
          onDeleteFolder: handleRequestDeleteFolder,
          onCreateNote: handleCreateNote,
          onRenameNote: handleRenameNote,
          onDeleteNote: handleRequestDeleteNote,
          onStudyFolderFlashcards: handleStudyFolderFlashcards,
          onStartFolderExam: handleStartFolderExam,
          onScanNotes: handleOpenScanModal,
          creatingFolderRequest,
          onClearCreateFolderRequest: () => setCreatingFolderRequest(false),
        }}
        topbarProps={{
          activeNote,
          activeFolderName: activeFolder?.name,
          saveStatus,
          userId: user?.id,
          folders,
        }}
      >
        <div className="relative flex h-full flex-col">
          {displayedError && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {displayedError}
              </span>
              <button
                type="button"
                onClick={() => setActionError('')}
                aria-label={t('common.close')}
                className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1">
            {activeNote ? (
              <EditorView
                note={activeNote}
                strictFolderMode={Boolean(strictPrefs?.[activeNote.folder_id])}
                focusMode={effectiveFocusMode}
                onToggleFocusMode={() => setFocusMode((prev) => !prev)}
                onChangeTitle={handleChangeTitle}
                onChangeContent={handleChangeContent}
                onChangeDate={handleChangeDate}
                onOpenFlashcards={handleOpenNoteFlashcards}
                onOpenExam={handleOpenNoteExam}
                onStudyCsvBlock={handleStudyCsvBlock}
                onQuickAddCard={() => setQuickAddCardOpen(true)}
                onQuickAddQuestion={() => setQuickAddQuestionOpen(true)}
                onManageCards={() => setManageCardsOpen(true)}
              />
            ) : (
              <TodayReviewView
                summary={todaySummary}
                studyDays={studyDays}
                hasFolders={folders.length > 0}
                onStartTodayReview={handleStartTodayReview}
                onReviewAllCards={handleReviewAllTodayCards}
                onStudyFolder={(item) => handleStudyFolderFlashcards(item.folder)}
                onOpenFirstFolderNote={handleOpenFirstFolderNote}
                onScanNotes={() => handleOpenScanModal(folders[0]?.id || null)}
                onCreateNote={
                  folders.length > 0 ? () => handleCreateNote(folders[0].id) : null
                }
                onCreateFolder={() => {
                  setSidebarOpen(true);
                  setCreatingFolderRequest(true);
                }}
              />
            )}
          </div>
        </div>
      </AppLayout>

      <OnboardingModal
        isOpen={showOnboarding}
        onSelectDawTemplate={handleOnboardingDaw}
        onSelectCustomSubjects={handleOnboardingCustom}
        onSelectBlank={handleOnboardingBlank}
      />

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmState(null)}
      />

      {flashcardSession && (
        <FlashcardModal
          key={flashcardSession.sessionKey}
          isOpen
          onClose={() => setFlashcardSession(null)}
          title={flashcardSession.title}
          cards={flashcardSession.initialCards}
          statsByNoteId={statsByNoteId}
          noteRefDatesById={noteRefDatesById}
          targetNotesForAdd={targetNotesForAdd}
          targetCsvBody={flashcardSession.targetBlockRef}
          onMarkCard={handleMarkFlashcard}
          onResetProgress={handleResetFlashcards}
          onAddCard={handleAddFlashcard}
        />
      )}

      {examSession && (
        <ExamSimulatorModal
          key={examSession.sessionKey}
          isOpen
          onClose={() => setExamSession(null)}
          title={examSession.title}
          questions={examSession.questions}
          bestStats={examBestStats}
          onCompleteAttempt={handleCompleteExamAttempt}
          onMarkQuestionDoubt={handleMarkQuestionDoubt}
          onOpenAddQuestion={
            examSession.mode === 'note' ? () => setQuickAddQuestionOpen(true) : null
          }
        />
      )}

      <AddFlashcardModal
        isOpen={quickAddCardOpen}
        onClose={() => setQuickAddCardOpen(false)}
        onAdd={handleQuickAddCard}
      />

      {manageCardsOpen && activeNote && (
        <ManageFlashcardsModal
          key={`manage-${activeNote.id}`}
          isOpen
          onClose={() => setManageCardsOpen(false)}
          noteTitle={activeNote.title || t('common.untitled')}
          cards={activeNoteCards}
          onSaveCards={handleSaveManagedCards}
        />
      )}

      {/* Botón flotante móvil (< 1024px) para importar o pegar apuntes sin abrir el menú lateral */}
      {!effectiveFocusMode &&
        folders.length > 0 &&
        !sidebarOpen &&
        !scanModalState &&
        !flashcardSession &&
        !examSession &&
        !manageCardsOpen &&
        !quickAddCardOpen &&
        !quickAddQuestionOpen &&
        !confirmState &&
        !showOnboarding && (
          <button
            type="button"
            onClick={() => handleOpenScanModal(activeFolder?.id || folders[0]?.id || null)}
            className="fixed right-4 bottom-5 z-20 inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-neutral-800 active:scale-[0.98] lg:hidden dark:border dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('editor.mobileImportFab')}</span>
          </button>
        )}

      <AddExamQuestionModal
        isOpen={quickAddQuestionOpen}
        onClose={() => setQuickAddQuestionOpen(false)}
        onAdd={handleQuickAddExamQuestion}
      />

      {scanModalState && (
        <ScanNotesModal
          key={scanModalState.key}
          isOpen
          onClose={() => setScanModalState(null)}
          folders={folders}
          defaultFolderId={scanModalState.defaultFolderId || activeFolder?.id}
          strictByFolderId={strictPrefs}
          onSaveScannedNote={handleSaveScannedNote}
        />
      )}
    </>
  );
}

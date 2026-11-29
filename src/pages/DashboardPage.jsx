import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useFolders } from '../hooks/useFolders';
import { useNotes } from '../hooks/useNotes';
import { useAutoSave } from '../hooks/useAutoSave';
import AppLayout from '../components/layout/AppLayout';
import EditorView from '../components/editor/EditorView';
import EmptyState from '../components/ui/EmptyState';
import ConfirmModal from '../components/ui/ConfirmModal';
import FlashcardModal from '../components/flashcards/FlashcardModal';
import AddFlashcardModal from '../components/flashcards/AddFlashcardModal';
import ExamSimulatorModal from '../components/exam/ExamSimulatorModal';
import AddExamQuestionModal from '../components/exam/AddExamQuestionModal';
import OnboardingModal from '../components/onboarding/OnboardingModal';
import ScanNotesModal from '../components/scan/ScanNotesModal';
import {
  appendCardToCsvContent,
  extractCsvBlocks,
  parseFlashcardsFromContent,
  parseFlashcardsFromCsv,
} from '../utils/parseFlashcards';
import { appendExamQuestionToContent, mergeExamStats } from '../utils/parseExam';
import {
  getExamQuestionsForNote,
  getExamQuestionsForNotes,
} from '../utils/generateAutoExam';
import { getDawTemplate } from '../utils/seedData';

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const { t, lang } = useLanguage();

  const [activeNoteId, setActiveNoteId] = useState(null);
  const activeNoteIdRef = useRef(activeNoteId);
  useEffect(() => {
    activeNoteIdRef.current = activeNoteId;
  }, [activeNoteId]);

  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [creatingFolderRequest, setCreatingFolderRequest] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [flashcardSession, setFlashcardSession] = useState(null);
  const [examSession, setExamSession] = useState(null);
  const [scanModalState, setScanModalState] = useState(null);
  const [quickAddCardOpen, setQuickAddCardOpen] = useState(false);
  const [quickAddQuestionOpen, setQuickAddQuestionOpen] = useState(false);
  const [actionError, setActionError] = useState('');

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

  // Seleccionar la primera nota disponible al iniciar si no hay ninguna activa
  useEffect(() => {
    if (!loadingFolders && !loadingNotes && !activeNoteId && notes.length > 0) {
      const firstNote = notes[0];
      setActiveNoteId(firstNote.id);
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        next.add(firstNote.folder_id);
        return next;
      });
    } else if (!loadingFolders && folders.length > 0 && expandedFolders.size === 0) {
      setExpandedFolders(new Set([folders[0].id]));
    }
  }, [loadingFolders, loadingNotes, activeNoteId, notes, folders, expandedFolders.size]);

  // Actualizar título de la pestaña del navegador
  useEffect(() => {
    if (activeNote) {
      document.title = `${activeNote.title || t('common.untitled')} · ${t('app.name')}`;
    } else {
      document.title = t('app.name');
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
          const remaining = notes.filter((n) => n.folder_id !== item.id);
          setActiveNoteId(remaining[0]?.id || null);
        }
      } else if (type === 'note') {
        await deleteNote(item.id);
        if (activeNoteId === item.id) {
          const remaining = notes.filter((n) => n.id !== item.id);
          setActiveNoteId(remaining[0]?.id || null);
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
  const showOnboarding =
    !loadingFolders && !foldersError && folders.length === 0;

  const handleOnboardingDaw = async () => {
    const template = getDawTemplate(lang);
    const createdFolders = await createFolders(template.folders);
    if (createdFolders.length > 0) {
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

  // --- Flashcards ---
  const statsByNoteId = useMemo(() => {
    const map = {};
    for (const n of notes) {
      map[n.id] = n.flashcard_stats || {};
    }
    return map;
  }, [notes]);

  const targetNotesForAdd = useMemo(() => {
    if (!flashcardSession) return [];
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

  const handleMarkFlashcard = useCallback(
    async (noteId, cardId, status) => {
      try {
        await updateFlashcardStats(noteId, { [cardId]: status });
      } catch (err) {
        setActionError(err.message || t('errors.flashcardSave'));
      }
    },
    [updateFlashcardStats, t]
  );

  const handleResetFlashcards = useCallback(
    async (cardsToReset) => {
      const grouped = new Map();
      for (const c of cardsToReset) {
        if (!c.noteId) continue;
        if (!grouped.has(c.noteId)) grouped.set(c.noteId, []);
        grouped.get(c.noteId).push(c.id);
      }

      try {
        await Promise.all(
          Array.from(grouped.entries()).map(([noteId, cardIds]) =>
            updateFlashcardStats(noteId, (prev) => {
              const next = { ...prev };
              for (const id of cardIds) {
                delete next[id];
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
    const { questions } = getExamQuestionsForNote(current, lang);
    setExamSession({
      sessionKey: `exam-note-${current.id}-${Date.now()}`,
      mode: 'note',
      noteId: current.id,
      title: t('exam.noteTitle', { title: current.title || t('common.untitled') }),
      questions,
    });
  }, [t, lang]);

  const handleStartFolderExam = useCallback(
    (folder) => {
      if (!folder) return;
      const folderNotes = notes.filter((n) => n.folder_id === folder.id);
      const allQuestions = getExamQuestionsForNotes(folderNotes, lang);
      const folderLabel = `${folder.icon ? `${folder.icon} ` : ''}${folder.name}`;
      setExamSession({
        sessionKey: `exam-folder-${folder.id}-${Date.now()}`,
        mode: 'folder',
        folderId: folder.id,
        title: t('exam.folderTitle', { name: folderLabel }),
        questions: allQuestions,
      });
    },
    [notes, t, lang]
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
      if (!examSession || examSession.mode !== 'note' || !examSession.noteId) return;
      try {
        await updateExamStats(examSession.noteId, (prev) =>
          mergeExamStats(prev, correct, total)
        );
      } catch (err) {
        setActionError(err.message || t('errors.examSave'));
      }
    },
    [examSession, updateExamStats, t]
  );

  // --- Escáner IA ---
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
        setActiveNoteId(created.id);
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    },
    [createNote, flushPending]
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
        sidebarProps={{
          userEmail: user?.email,
          onSignOut: handleSignOut,
          folders,
          notes,
          loading: loadingFolders || loadingNotes,
          expandedFolders,
          activeNoteId: activeNote?.id,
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
                onChangeTitle={handleChangeTitle}
                onChangeContent={handleChangeContent}
                onChangeDate={handleChangeDate}
                onOpenFlashcards={handleOpenNoteFlashcards}
                onOpenExam={handleOpenNoteExam}
                onStudyCsvBlock={handleStudyCsvBlock}
                onQuickAddCard={() => setQuickAddCardOpen(true)}
                onQuickAddQuestion={() => setQuickAddQuestionOpen(true)}
              />
            ) : (
              <EmptyState
                hasFolders={folders.length > 0}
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
          onSaveScannedNote={handleSaveScannedNote}
        />
      )}
    </>
  );
}

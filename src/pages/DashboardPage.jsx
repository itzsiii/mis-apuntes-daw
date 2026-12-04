import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Plus, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useToast } from '../hooks/useToast';
import { useFolders } from '../hooks/useFolders';
import { useNotes } from '../hooks/useNotes';
import { useAutoSave } from '../hooks/useAutoSave';
import AppLayout from '../components/layout/AppLayout';
import EditorView from '../components/editor/EditorView';
import NoteHistoryModal from '../components/editor/NoteHistoryModal';
import HomeHubView from '../components/dashboard/HomeHubView';
import TodayReviewView from '../components/dashboard/TodayReviewView';
import ConfirmModal from '../components/ui/ConfirmModal';
import MoveTargetModal from '../components/folders/MoveTargetModal';
import TrashModal from '../components/trash/TrashModal';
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
import { exportLibraryAsZip } from '../utils/exportZip';
import { toDateInputValue } from '../utils/dates';
import {
  buildTodayReviewSummary,
  computeDailyGoalProgress,
  computeNextCardStat,
  loadDailyGoal,
  loadStudyDays,
  normalizeNoteStatsMap,
  recordStudyDay,
  saveDailyGoal,
} from '../utils/srs';
import {
  loadExpandedFolders,
  loadFolderStrictPrefs,
  saveExpandedFolders,
  saveFolderStrictPrefs,
} from '../utils/studyCounts';
import {
  findQuickNotesFolder,
  getEffectiveSpaceType,
  getFolderPath,
  getSubtreeFolderIds,
  getTrashedAncestorIds,
  normalizeBulkSelection,
} from '../utils/folderTree';
import {
  clearNoteHistory,
  getNoteHistory,
  saveNoteSnapshot,
} from '../utils/noteHistory';
import {
  canTriggerSilentSync,
  SILENT_SYNC_COOLDOWN_MS,
} from '../utils/realtimeSync';

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const userId = user?.id || null;

  const [activeNoteId, setActiveNoteId] = useState(null);
  const [activeView, setActiveView] = useState('home'); // 'home' | 'today' | 'note'
  const [quickEditRequest, setQuickEditRequest] = useState(null);
  const activeNoteIdRef = useRef(activeNoteId);
  const hasPendingSaveForNoteRef = useRef(() => false);
  useEffect(() => {
    activeNoteIdRef.current = activeNoteId;
  }, [activeNoteId]);

  const [expandedState, setExpandedState] = useState(() => ({
    userId,
    set: loadExpandedFolders(userId),
  }));
  const expandedInitialized =
    expandedState.userId === userId ? expandedState.set : loadExpandedFolders(userId);
  const expandedFolders = useMemo(
    () => expandedInitialized || new Set(),
    [expandedInitialized]
  );

  const updateExpandedFolders = useCallback(
    (updater) => {
      setExpandedState((prev) => {
        const base =
          prev.userId === userId
            ? prev.set || new Set()
            : loadExpandedFolders(userId) || new Set();
        const next = typeof updater === 'function' ? updater(base) : updater;
        const nextSet = next instanceof Set ? next : new Set(next);
        saveExpandedFolders(userId, nextSet);
        return { userId, set: nextSet };
      });
    },
    [userId]
  );

  const [strictPrefs, setStrictPrefs] = useState(loadFolderStrictPrefs);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [focusMode, setFocusMode] = useState(false);
  const [creatingFolderRequest, setCreatingFolderRequest] = useState(false);

  // Modales y estado de acciones
  const [confirmState, setConfirmState] = useState(null);
  const [moveTargetState, setMoveTargetState] = useState(null);
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [flashcardSession, setFlashcardSession] = useState(null);
  const [examSession, setExamSession] = useState(null);
  const [scanModalState, setScanModalState] = useState(null);
  const [quickAddCardOpen, setQuickAddCardOpen] = useState(false);
  const [manageCardsOpen, setManageCardsOpen] = useState(false);
  const [quickAddQuestionOpen, setQuickAddQuestionOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  // Selección múltiple (Bulk Move / Trash)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFolderIds, setSelectedFolderIds] = useState(() => new Set());
  const [selectedNoteIds, setSelectedNoteIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const creatingNoteLockRef = useRef(false);
  const trashBusyRef = useRef(false);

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

  const [dailyGoalState, setDailyGoalState] = useState(() => ({
    userId,
    value: loadDailyGoal(userId),
  }));

  const dailyGoal = useMemo(
    () =>
      dailyGoalState.userId === userId
        ? dailyGoalState.value
        : loadDailyGoal(userId),
    [dailyGoalState, userId]
  );

  const handleChangeDailyGoal = useCallback(
    (nextGoal) => {
      const saved = saveDailyGoal(userId, nextGoal);
      setDailyGoalState({ userId, value: saved });
    },
    [userId]
  );

  const {
    notes,
    trashedNotes,
    loading: loadingNotes,
    error: notesError,
    fetchNotes,
    createNote,
    renameNote,
    moveNote,
    moveNotes,
    restoreNoteFolders,
    softDeleteNotes,
    softDeleteNotesByFolders,
    restoreNotes,
    permanentlyDeleteNotes,
    emptyTrashedNotes,
    removeTrashedNotesByFolders,
    patchLocalNote,
    updateFlashcardStats,
    updateExamStats,
    updateNoteContentNow,
  } = useNotes(user, hasPendingSaveForNoteRef);

  const {
    folders,
    trashedFolders,
    loading: loadingFolders,
    error: foldersError,
    fetchFolders,
    createFolder,
    createFolders,
    createUnitsBatch,
    renameFolder,
    updateFolderSpaceType,
    moveFolder,
    moveFolders,
    restoreFolderParents,
    softDeleteFolders,
    restoreFolders,
    permanentlyDeleteFolders,
    emptyTrashedFolders,
  } = useFolders(user);

  const trashedFoldersRef = useRef(trashedFolders);
  useEffect(() => {
    trashedFoldersRef.current = trashedFolders;
  }, [trashedFolders]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  const activeNoteRef = useRef(activeNote);
  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  // Sembrar instantánea inicial cuando se abre un apunte sin historial local previo
  useEffect(() => {
    if (
      activeNote?.id &&
      (activeNote.content || '').trim().length > 0 &&
      getNoteHistory(activeNote.id).length === 0
    ) {
      saveNoteSnapshot(activeNote.id, {
        title: activeNote.title || '',
        content: activeNote.content || '',
      });
    }
  }, [activeNote?.id, activeNote?.title, activeNote?.content]);

  const activeFolder = useMemo(
    () =>
      activeNote ? folders.find((f) => f.id === activeNote.folder_id) || null : null,
    [folders, activeNote]
  );

  const activeFolderPath = useMemo(
    () => (activeNote?.folder_id ? getFolderPath(activeNote.folder_id, folders) : []),
    [activeNote, folders]
  );

  const activeSpaceType = useMemo(
    () =>
      activeNote?.folder_id
        ? getEffectiveSpaceType(activeNote.folder_id, folders)
        : 'study',
    [activeNote, folders]
  );

  const firstStudyFolder = useMemo(
    () =>
      folders.find((f) => getEffectiveSpaceType(f.id, folders) === 'study') ||
      folders[0] ||
      null,
    [folders]
  );

  const resolvedView = activeNote
    ? 'note'
    : activeView === 'today'
      ? 'today'
      : 'home';

  const effectiveFocusMode = Boolean(activeNote && focusMode);
  const showOnboarding =
    !loadingFolders &&
    !loadingNotes &&
    !foldersError &&
    folders.length === 0 &&
    trashedFolders.length === 0 &&
    trashedNotes.length === 0;

  // Solo en cuentas sin estado guardado previo en localStorage, expandir la primera carpeta raíz
  useEffect(() => {
    if (!loadingFolders && folders.length > 0 && expandedInitialized === null) {
      const firstRoot = folders.find((f) => !f.parent_id) || folders[0];
      updateExpandedFolders(new Set([firstRoot.id]));
    }
  }, [loadingFolders, folders, expandedInitialized, updateExpandedFolders]);

  const clearSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedFolderIds(new Set());
    setSelectedNoteIds(new Set());
  }, []);

  // Atajos globales: Esc para salir de selección o Modo Enfoque; Ctrl+Shift+F para Enfoque
  useEffect(() => {
    const hasOpenModal = Boolean(
      confirmState ||
        moveTargetState ||
        trashModalOpen ||
        historyModalOpen ||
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

      if (e.key === 'Escape' && !hasOpenModal && !document.querySelector('[role="dialog"]')) {
        if (selectionMode) {
          e.preventDefault();
          clearSelection();
          return;
        }
        if (effectiveFocusMode) {
          e.preventDefault();
          setFocusMode(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    effectiveFocusMode,
    selectionMode,
    clearSelection,
    confirmState,
    moveTargetState,
    trashModalOpen,
    historyModalOpen,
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
    if (resolvedView === 'note' && activeNote) {
      document.title = `${activeNote.title || t('common.untitled')} · ${t('app.name')}`;
    } else if (resolvedView === 'today') {
      document.title = `${t('sidebar.today')} · ${t('app.name')}`;
    } else {
      document.title = `${t('sidebar.home')} · ${t('app.name')}`;
    }
    return () => {
      document.title = t('app.name');
    };
  }, [resolvedView, activeNote, t]);

  const handleAutoSaved = useCallback(
    (saved) => {
      if (saved?.id) {
        patchLocalNote(saved.id, { updated_at: saved.updated_at });
        const latest = activeNoteRef.current;
        if (latest?.id === saved.id) {
          saveNoteSnapshot(saved.id, {
            title: latest.title || '',
            content: latest.content || '',
          });
        }
      }
    },
    [patchLocalNote]
  );

  const {
    saveStatus,
    hasPendingSaveForNote,
    scheduleSave,
    flush,
    cancelPending,
  } = useAutoSave({
    note: activeNote,
    onSaved: handleAutoSaved,
    defaultTitle: t('common.untitled'),
    delay: 1000,
  });

  useEffect(() => {
    hasPendingSaveForNoteRef.current = hasPendingSaveForNote;
  }, [hasPendingSaveForNote]);

  // Respaldo silencioso al volver a la pestaña o recuperar conexión (cooldown de 3s)
  const lastSilentSyncRef = useRef(0);
  const silentSyncInFlightRef = useRef(false);

  const runSilentSync = useCallback(async () => {
    if (!userId || loadingFolders || loadingNotes) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const now = Date.now();
    if (
      !canTriggerSilentSync(
        lastSilentSyncRef.current,
        now,
        silentSyncInFlightRef.current,
        SILENT_SYNC_COOLDOWN_MS
      )
    ) {
      return;
    }

    lastSilentSyncRef.current = now;
    silentSyncInFlightRef.current = true;
    try {
      await Promise.all([
        fetchFolders({ silent: true }),
        fetchNotes({ silent: true }),
      ]);
    } finally {
      silentSyncInFlightRef.current = false;
    }
  }, [userId, loadingFolders, loadingNotes, fetchFolders, fetchNotes]);

  useEffect(() => {
    if (!userId) return undefined;
    lastSilentSyncRef.current = Date.now();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runSilentSync();
      }
    };

    const handleOnline = () => {
      void runSilentSync();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, [userId, runSilentSync]);

  const handleToggleExpand = useCallback(
    (folderId) => {
      updateExpandedFolders((prev) => {
        const next = new Set(prev);
        if (next.has(folderId)) {
          next.delete(folderId);
        } else {
          next.add(folderId);
        }
        return next;
      });
    },
    [updateExpandedFolders]
  );

  const handleExpandFolder = useCallback(
    (folderId, sourceFolders = folders) => {
      if (!folderId) return;
      const ancestors = getFolderPath(folderId, sourceFolders).map((f) => f.id);
      updateExpandedFolders((prev) => {
        const next = new Set(prev);
        next.add(folderId);
        for (const id of ancestors) next.add(id);
        return next;
      });
    },
    [folders, updateExpandedFolders]
  );

  const handleSelectNote = useCallback(
    (note) => {
      if (!note) return;
      if (activeNoteIdRef.current && activeNoteIdRef.current !== note.id) {
        flush();
      }
      setFocusMode(false);
      setActiveNoteId(note.id);
      setActiveView('note');
      handleExpandFolder(note.folder_id);
    },
    [flush, handleExpandFolder]
  );

  const handleSelectHome = useCallback(() => {
    flush();
    setFocusMode(false);
    setActiveNoteId(null);
    setActiveView('home');
  }, [flush]);

  const handleSelectToday = useCallback(() => {
    flush();
    setFocusMode(false);
    setActiveNoteId(null);
    setActiveView('today');
  }, [flush]);

  // --- Selección múltiple ---
  const handleToggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) {
        setSelectedFolderIds(new Set());
        setSelectedNoteIds(new Set());
      }
      return !prev;
    });
  }, []);

  const handleToggleSelectFolder = useCallback((folderId) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }, []);

  const handleToggleSelectNote = useCallback((noteId) => {
    setSelectedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  }, []);

  const handleCtrlSelectFolder = useCallback((folderId) => {
    setSelectionMode(true);
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }, []);

  const handleCtrlSelectNote = useCallback((noteId) => {
    setSelectionMode(true);
    setSelectedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  }, []);

  const normalizedBulkSelection = useMemo(() => {
    const normalized = normalizeBulkSelection(
      selectedFolderIds,
      selectedNoteIds,
      folders,
      notes
    );
    return {
      ...normalized,
      totalSelectedCount: selectedFolderIds.size + selectedNoteIds.size,
    };
  }, [selectedFolderIds, selectedNoteIds, folders, notes]);

  // --- CRUD Carpetas y Apuntes ---
  const handleCreateFolder = async (name, icon = '📁', spaceType = 'study') => {
    setActionError('');
    try {
      const created = await createFolder({
        name,
        icon,
        parentId: null,
        spaceType,
      });
      if (created) {
        updateExpandedFolders((prev) => new Set(prev).add(created.id));
      }
      return created;
    } catch (err) {
      setActionError(err.message || t('errors.createFolder'));
      throw err;
    }
  };

  const handleToggleSpaceType = async (folderId, nextSpaceType) => {
    setActionError('');
    try {
      await updateFolderSpaceType(folderId, nextSpaceType);
    } catch (err) {
      setActionError(err.message || t('errors.spaceType'));
      throw err;
    }
  };

  const handleCreateSubfolder = async (name, parentId) => {
    setActionError('');
    try {
      const created = await createFolder({ name, icon: '', parentId });
      if (created) {
        if (strictPrefs?.[parentId]) {
          setStrictPrefs((prev) => {
            const next = { ...prev, [created.id]: true };
            saveFolderStrictPrefs(next);
            return next;
          });
        }
        handleExpandFolder(parentId);
      }
      return created;
    } catch (err) {
      const msg =
        err?.code === 'MAX_FOLDER_DEPTH'
          ? t('errors.maxDepthReached')
          : err.message || t('errors.createFolder');
      setActionError(msg);
      throw err;
    }
  };

  const handleCreateUnitsBatch = async (parentFolderId) => {
    setActionError('');
    try {
      const created = await createUnitsBatch(parentFolderId, 4, lang);
      if (created.length > 0 && strictPrefs?.[parentFolderId]) {
        setStrictPrefs((prev) => {
          const next = { ...prev };
          for (const unit of created) {
            next[unit.id] = true;
          }
          saveFolderStrictPrefs(next);
          return next;
        });
      }
      handleExpandFolder(parentFolderId);
      return created;
    } catch (err) {
      const msg =
        err?.code === 'MAX_FOLDER_DEPTH'
          ? t('errors.maxDepthReached')
          : err.message || t('errors.createUnits');
      setActionError(msg);
      return [];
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

  const handleCreateNote = async (folderId) => {
    if (creatingNoteLockRef.current) return;
    creatingNoteLockRef.current = true;
    setActionError('');
    try {
      const targetFolderId = folderId || folders[0]?.id;
      if (!targetFolderId) return;

      flush();
      const created = await createNote(targetFolderId, t('note.newDefault'));
      if (created) {
        handleExpandFolder(targetFolderId);
        setFocusMode(false);
        setActiveNoteId(created.id);
        setActiveView('note');
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    } catch (err) {
      setActionError(err.message || t('errors.createNote'));
    } finally {
      creatingNoteLockRef.current = false;
    }
  };

  const handleCreateQuickNote = async () => {
    if (creatingNoteLockRef.current) return;
    creatingNoteLockRef.current = true;
    setActionError('');
    try {
      flush();
      let quickFolder = findQuickNotesFolder(folders);
      let nextFoldersSource = folders;

      if (!quickFolder) {
        quickFolder = await createFolder({
          name: t('sidebar.quickNotesFolderName'),
          icon: '📥',
          parentId: null,
          spaceType: 'general',
        });
        if (!quickFolder) return;
        nextFoldersSource = [
          ...folders.filter((f) => f.id !== quickFolder.id),
          quickFolder,
        ];
      }

      const created = await createNote(quickFolder.id, t('note.newDefault'), {
        noteDate: toDateInputValue(),
        content: '',
      });
      if (created) {
        handleExpandFolder(quickFolder.id, nextFoldersSource);
        setFocusMode(false);
        setActiveNoteId(created.id);
        setActiveView('note');
        setQuickEditRequest({ noteId: created.id, token: Date.now() });
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    } catch (err) {
      setActionError(err.message || t('errors.createNote'));
    } finally {
      creatingNoteLockRef.current = false;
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

  // --- Envío a Papelera (borrado lógico) con Deshacer y cierre seguro del editor ---
  const handleTrashFolder = async (folder) => {
    if (!folder || trashBusyRef.current) return;
    trashBusyRef.current = true;
    setActionError('');

    const subtreeIds = getSubtreeFolderIds(folder.id, folders);
    const subtreeSet = new Set(subtreeIds);
    const activeNotesInside = notes
      .filter((n) => subtreeSet.has(n.folder_id))
      .map((n) => n.id);

    cancelPending(activeNotesInside);

    if (activeNoteRef.current && subtreeSet.has(activeNoteRef.current.folder_id)) {
      setFocusMode(false);
      setActiveNoteId(null);
      setActiveView('home');
    }

    try {
      const deletedAt = new Date().toISOString();
      const { affectedIds: affectedFolderIds } = await softDeleteFolders(
        [folder.id],
        deletedAt
      );
      const affectedNoteIds = await softDeleteNotesByFolders(
        affectedFolderIds,
        deletedAt
      );

      updateExpandedFolders((prev) => {
        const next = new Set(prev);
        for (const id of affectedFolderIds) next.delete(id);
        return next;
      });

      showToast({
        message: t('toast.trashedFolder', { name: folder.name }),
        onUndo: async () => {
          try {
            const ancestorIds = getTrashedAncestorIds(
              folder.parent_id,
              folders,
              trashedFoldersRef.current
            );
            const foldersToRestore = Array.from(
              new Set([...ancestorIds, ...affectedFolderIds])
            );
            await restoreFolders(foldersToRestore);
            if (affectedNoteIds.length > 0) {
              await restoreNotes(affectedNoteIds);
            }
          } catch (err) {
            setActionError(err.message || t('errors.undo'));
            throw err;
          }
        },
      });
    } catch (err) {
      setActionError(err.message || t('errors.trash'));
    } finally {
      trashBusyRef.current = false;
    }
  };

  const handleTrashNote = async (note) => {
    if (!note || trashBusyRef.current) return;
    trashBusyRef.current = true;
    setActionError('');

    cancelPending([note.id]);
    if (activeNoteIdRef.current === note.id) {
      setFocusMode(false);
      setActiveNoteId(null);
      setActiveView('home');
    }

    try {
      const deletedAt = new Date().toISOString();
      const affectedNoteIds = await softDeleteNotes([note.id], deletedAt);

      showToast({
        message: t('toast.trashedNote', {
          name: note.title || t('common.untitled'),
        }),
        onUndo: async () => {
          try {
            const ancestorIds = getTrashedAncestorIds(
              note.folder_id,
              folders,
              trashedFoldersRef.current
            );
            if (ancestorIds.length > 0) {
              await restoreFolders(ancestorIds);
            }
            if (affectedNoteIds.length > 0) {
              await restoreNotes(affectedNoteIds);
            }
          } catch (err) {
            setActionError(err.message || t('errors.undo'));
            throw err;
          }
        },
      });
    } catch (err) {
      setActionError(err.message || t('errors.trash'));
    } finally {
      trashBusyRef.current = false;
    }
  };

  const handleBulkTrash = async () => {
    if (bulkBusy || normalizedBulkSelection.totalSelectedCount === 0) return;
    setBulkBusy(true);
    setActionError('');

    const { rootFolderIds, standaloneNotes, coveredFolderIds } = normalizedBulkSelection;
    const standaloneIds = standaloneNotes.map((n) => n.id);
    const notesInCoveredFolders = notes
      .filter((n) => coveredFolderIds.has(n.folder_id))
      .map((n) => n.id);
    const allPotentialNotes = Array.from(
      new Set([...notesInCoveredFolders, ...standaloneIds])
    );

    cancelPending(allPotentialNotes);

    const active = activeNoteRef.current;
    if (
      active &&
      (coveredFolderIds.has(active.folder_id) || allPotentialNotes.includes(active.id))
    ) {
      setFocusMode(false);
      setActiveNoteId(null);
      setActiveView('home');
    }

    try {
      const deletedAt = new Date().toISOString();
      let affectedFolderIds = [];
      let affectedNotesFromFolders = [];
      let affectedNotesDirect = [];

      if (rootFolderIds.length > 0) {
        const res = await softDeleteFolders(rootFolderIds, deletedAt);
        affectedFolderIds = res.affectedIds;
        if (affectedFolderIds.length > 0) {
          affectedNotesFromFolders = await softDeleteNotesByFolders(
            affectedFolderIds,
            deletedAt
          );
        }
      }

      if (standaloneIds.length > 0) {
        affectedNotesDirect = await softDeleteNotes(standaloneIds, deletedAt);
      }

      const allAffectedNotes = Array.from(
        new Set([...affectedNotesFromFolders, ...affectedNotesDirect])
      );

      updateExpandedFolders((prev) => {
        const next = new Set(prev);
        for (const id of affectedFolderIds) next.delete(id);
        return next;
      });

      const toastCount = normalizedBulkSelection.totalSelectedCount;
      clearSelection();

      showToast({
        message: t('toast.trashedBulk', { count: toastCount }),
        onUndo: async () => {
          try {
            if (affectedFolderIds.length > 0) {
              await restoreFolders(affectedFolderIds);
            }
            if (allAffectedNotes.length > 0) {
              await restoreNotes(allAffectedNotes);
            }
          } catch (err) {
            setActionError(err.message || t('errors.undo'));
            throw err;
          }
        },
      });
    } catch (err) {
      setActionError(err.message || t('errors.trash'));
    } finally {
      setBulkBusy(false);
    }
  };

  // --- Movimiento individual y en lote con Deshacer ---
  const handleConfirmMoveTarget = async (targetFolderId) => {
    if (!moveTargetState) return;
    const { mode, item } = moveTargetState;
    setActionError('');

    try {
      if (mode === 'folder') {
        const prevParentId = item.parent_id || null;
        await moveFolder(item.id, targetFolderId);
        if (targetFolderId) {
          handleExpandFolder(targetFolderId);
        }
        showToast({
          message: t('toast.movedFolder', { name: item.name }),
          onUndo: async () => {
            try {
              await moveFolder(item.id, prevParentId);
            } catch (err) {
              setActionError(err.message || t('errors.undo'));
              throw err;
            }
          },
        });
      } else if (mode === 'note') {
        const prevFolderId = item.folder_id;
        await moveNote(item.id, targetFolderId);
        handleExpandFolder(targetFolderId);
        showToast({
          message: t('toast.movedNote', {
            name: item.title || t('common.untitled'),
          }),
          onUndo: async () => {
            try {
              await moveNote(item.id, prevFolderId);
            } catch (err) {
              setActionError(err.message || t('errors.undo'));
              throw err;
            }
          },
        });
      } else if (mode === 'bulk') {
        setBulkBusy(true);
        const { rootFolderIds, standaloneNotes, totalSelectedCount } =
          normalizedBulkSelection;

        const prevFolderEntries = rootFolderIds.map((id) => ({
          id,
          parentId: folders.find((f) => f.id === id)?.parent_id || null,
        }));
        const prevNoteEntries = standaloneNotes.map((n) => ({
          id: n.id,
          folderId: n.folder_id,
        }));

        await Promise.all([
          rootFolderIds.length > 0
            ? moveFolders(rootFolderIds, targetFolderId)
            : Promise.resolve(),
          standaloneNotes.length > 0 && targetFolderId
            ? moveNotes(
                standaloneNotes.map((n) => n.id),
                targetFolderId
              )
            : Promise.resolve(),
        ]);

        if (targetFolderId) {
          handleExpandFolder(targetFolderId);
        }
        clearSelection();

        showToast({
          message: t('toast.movedBulk', { count: totalSelectedCount }),
          onUndo: async () => {
            try {
              await Promise.all([
                restoreFolderParents(prevFolderEntries),
                restoreNoteFolders(prevNoteEntries),
              ]);
            } catch (err) {
              setActionError(err.message || t('errors.undo'));
              throw err;
            }
          },
        });
      }
    } catch (err) {
      if (mode === 'folder' || mode === 'bulk') {
        setActionError(
          err?.code === 'MAX_FOLDER_DEPTH'
            ? t('errors.maxDepthReached')
            : err.message || t('errors.moveFolder')
        );
      } else {
        setActionError(err.message || t('errors.moveNote'));
      }
      throw err;
    } finally {
      setBulkBusy(false);
    }
  };

  // --- Papelera: Restaurar y Eliminar Definitivamente ---
  const handleRestoreFolderFromTrash = async (folder) => {
    setActionError('');
    try {
      const ancestorIds = getTrashedAncestorIds(
        folder.parent_id,
        folders,
        trashedFolders
      );
      const subtreeIds = getSubtreeFolderIds(folder.id, trashedFolders);
      const targetDeletedMs = Date.parse(folder.deleted_at || '');
      const matchingBatchFolderIds = trashedFolders
        .filter((f) => {
          if (!subtreeIds.includes(f.id)) return false;
          if (f.id === folder.id) return true;
          const ms = Date.parse(f.deleted_at || '');
          return (
            Number.isFinite(targetDeletedMs) &&
            Number.isFinite(ms) &&
            Math.abs(ms - targetDeletedMs) <= 5000
          );
        })
        .map((f) => f.id);

      const batchSet = new Set(matchingBatchFolderIds);
      const matchingBatchNoteIds = trashedNotes
        .filter((n) => {
          if (!batchSet.has(n.folder_id)) return false;
          const ms = Date.parse(n.deleted_at || '');
          return (
            Number.isFinite(targetDeletedMs) &&
            Number.isFinite(ms) &&
            Math.abs(ms - targetDeletedMs) <= 5000
          );
        })
        .map((n) => n.id);

      const folderIdsToRestore = Array.from(
        new Set([...ancestorIds, ...matchingBatchFolderIds])
      );

      const restoredFolders = await restoreFolders(folderIdsToRestore);
      if (matchingBatchNoteIds.length > 0) {
        await restoreNotes(matchingBatchNoteIds);
      }

      handleExpandFolder(folder.id, [...folders, ...restoredFolders]);
      showToast({
        message: t('toast.restoredFolder', { name: folder.name }),
      });
    } catch (err) {
      setActionError(err.message || t('errors.restore'));
    }
  };

  const handleRestoreNoteFromTrash = async (note) => {
    setActionError('');
    try {
      const ancestorIds = getTrashedAncestorIds(
        note.folder_id,
        folders,
        trashedFolders
      );
      let restoredAncestors = [];
      if (ancestorIds.length > 0) {
        restoredAncestors = await restoreFolders(ancestorIds);
      }
      await restoreNotes([note.id]);

      if (note.folder_id) {
        handleExpandFolder(note.folder_id, [...folders, ...restoredAncestors]);
      }
      showToast({
        message: t('toast.restoredNote', {
          name: note.title || t('common.untitled'),
        }),
      });
    } catch (err) {
      setActionError(err.message || t('errors.restore'));
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!confirmState) return;
    const { type, item } = confirmState;
    setActionError('');

    try {
      if (type === 'permanentFolder') {
        const subtreeIds = getSubtreeFolderIds(item.id, trashedFolders);
        const subtreeSet = new Set(subtreeIds);
        const notesInside = trashedNotes.filter((n) => subtreeSet.has(n.folder_id));
        const removedSubtree = await permanentlyDeleteFolders([item.id]);
        removeTrashedNotesByFolders(removedSubtree);
        for (const n of notesInside) clearNoteHistory(n.id);
      } else if (type === 'permanentNote') {
        await permanentlyDeleteNotes([item.id]);
        clearNoteHistory(item.id);
      } else if (type === 'emptyTrash') {
        const allTrashedNoteIds = trashedNotes.map((n) => n.id);
        await Promise.all([emptyTrashedFolders(), emptyTrashedNotes()]);
        for (const id of allTrashedNoteIds) clearNoteHistory(id);
        showToast({ message: t('toast.trashEmptied'), variant: 'info' });
      }
      setConfirmState(null);
    } catch (err) {
      setActionError(err.message || t('errors.permanentDelete'));
    }
  };

  // --- Edición e Historial local ---
  const handleChangeTitle = useCallback(
    (nextTitle) => {
      const current = activeNoteRef.current;
      if (!current || current.deleted_at) return;
      activeNoteRef.current = { ...current, title: nextTitle };
      patchLocalNote(current.id, { title: nextTitle });
      scheduleSave(current.id, { title: nextTitle });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleChangeContent = useCallback(
    (nextContent) => {
      const current = activeNoteRef.current;
      if (!current || current.deleted_at) return;
      activeNoteRef.current = { ...current, content: nextContent };
      patchLocalNote(current.id, { content: nextContent });
      scheduleSave(current.id, { content: nextContent });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleChangeDate = useCallback(
    (nextDate) => {
      const current = activeNoteRef.current;
      if (!current || current.deleted_at) return;
      const resolvedDate = nextDate || null;
      activeNoteRef.current = { ...current, note_date: resolvedDate };
      patchLocalNote(current.id, { note_date: resolvedDate });
      scheduleSave(current.id, { note_date: resolvedDate });
    },
    [patchLocalNote, scheduleSave]
  );

  const handleRestoreHistorySnapshot = useCallback(
    async (snapshot) => {
      const current = activeNoteRef.current;
      if (!current || !snapshot) return;

      cancelPending([current.id]);

      if ((current.content || '').trim().length > 0) {
        saveNoteSnapshot(
          current.id,
          { title: current.title || '', content: current.content || '' },
          { force: true }
        );
      }

      const nextTitle = snapshot.title || t('common.untitled');
      await updateNoteContentNow(current.id, snapshot.content, { title: nextTitle });
      showToast({
        message: t('history.restoredToast'),
        variant: 'info',
      });
    },
    [cancelPending, updateNoteContentNow, showToast, t]
  );

  const handleSignOut = async () => {
    await flush();
    // Salir al inicio público antes de cerrar sesión para evitar el rebote a /login
    navigate('/', { replace: true });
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
    const courseFolder = await createFolder({
      name: template.course.name,
      icon: template.course.icon,
      parentId: null,
    });
    if (!courseFolder) return;

    const createdSubjects = await createFolders(template.folders, courseFolder.id);
    const allCreated = [courseFolder, ...createdSubjects];

    setStrictPrefs((prev) => {
      const next = { ...prev };
      for (const f of allCreated) {
        next[f.id] = true;
      }
      saveFolderStrictPrefs(next);
      return next;
    });

    if (createdSubjects.length > 0) {
      const firstSubject = createdSubjects[0];
      const welcome = await createNote(firstSubject.id, template.welcome.title, {
        content: template.welcome.content,
      });
      updateExpandedFolders(new Set([courseFolder.id, firstSubject.id]));
      if (welcome) {
        setActiveNoteId(welcome.id);
        setActiveView('note');
      }
    } else {
      updateExpandedFolders(new Set([courseFolder.id]));
    }
  };

  const handleOnboardingCustom = async (items) => {
    const created = await createFolders(items, null);
    if (created.length > 0) {
      updateExpandedFolders(new Set([created[0].id]));
    }
  };

  const handleOnboardingBlank = async () => {
    const created = await createFolder({
      name: t('onboarding.blankFolderName'),
      icon: '📁',
      parentId: null,
    });
    if (created) {
      updateExpandedFolders(new Set([created.id]));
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
      const subtreeSet = new Set(
        getSubtreeFolderIds(flashcardSession.folderId, folders)
      );
      return notes.filter((n) => subtreeSet.has(n.folder_id));
    }
    return notes.filter((n) => n.id === flashcardSession.noteId);
  }, [flashcardSession, folders, notes]);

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
      const subtreeSet = new Set(getSubtreeFolderIds(folder.id, folders));
      const folderNotes = notes.filter((n) => subtreeSet.has(n.folder_id));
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
    [folders, notes, t]
  );

  const handleStartTodayReview = useCallback(() => {
    if (todaySummary.dueCards.length === 0) return;
    const { sessionTargetCount } = computeDailyGoalProgress(
      todaySummary.reviewedTodayCount,
      todaySummary.dueCount,
      dailyGoal
    );
    setFlashcardSession({
      sessionKey: `today-${Date.now()}`,
      mode: 'today',
      title: t('today.flashcardsTitle'),
      initialCards: todaySummary.dueCards,
      targetBlockRef: null,
      roundSize: sessionTargetCount || 10,
    });
  }, [
    todaySummary.dueCards,
    todaySummary.reviewedTodayCount,
    todaySummary.dueCount,
    dailyGoal,
    t,
  ]);

  const handleReviewAllTodayCards = useCallback(() => {
    const seenIds = new Set();
    const allCards = [];
    for (const f of todaySummary.folderSummaries) {
      for (const c of f.allCards) {
        const key = `${c.noteId}:${c.id}`;
        if (!seenIds.has(key)) {
          seenIds.add(key);
          allCards.push(c);
        }
      }
    }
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

      // Capturar valores previos antes de reiniciar para poder Deshacer en 1 clic
      const previousEntriesByNoteId = new Map();
      for (const [noteId, cardList] of grouped.entries()) {
        const noteObj = notes.find((n) => n.id === noteId);
        const currentStats = noteObj?.flashcard_stats || {};
        const savedEntries = {};
        for (const c of cardList) {
          if (currentStats[c.id] !== undefined) {
            savedEntries[c.id] = currentStats[c.id];
          }
          if (c.legacyId && currentStats[c.legacyId] !== undefined) {
            savedEntries[c.legacyId] = currentStats[c.legacyId];
          }
        }
        if (Object.keys(savedEntries).length > 0) {
          previousEntriesByNoteId.set(noteId, savedEntries);
        }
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

        showToast({
          message: t('toast.flashcardsReset'),
          onUndo: async () => {
            try {
              await Promise.all(
                Array.from(previousEntriesByNoteId.entries()).map(
                  ([noteId, savedEntries]) =>
                    updateFlashcardStats(noteId, (prev) => ({
                      ...prev,
                      ...savedEntries,
                    }))
                )
              );
              setFlashcardSession((prev) =>
                prev
                  ? { ...prev, sessionKey: `${prev.mode}-undo-${Date.now()}` }
                  : null
              );
            } catch (err) {
              setActionError(err.message || t('errors.undo'));
              throw err;
            }
          },
        });
      } catch (err) {
        setActionError(err.message || t('errors.flashcardReset'));
      }
    },
    [notes, updateFlashcardStats, showToast, t]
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
      const subtreeSet = new Set(getSubtreeFolderIds(folder.id, folders));
      const folderNotes = notes.filter((n) => subtreeSet.has(n.folder_id));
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
    [folders, notes, t, lang, strictPrefs]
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

  // --- Importar / Pegar apuntes ---
  const handleOpenScanModal = useCallback((defaultFolderId) => {
    setScanModalState({
      key: `scan-${Date.now()}`,
      defaultFolderId: defaultFolderId || null,
    });
  }, []);

  const handleSaveScannedNote = useCallback(
    async ({ folderId, title, content, noteDate }) => {
      flush();
      const created = await createNote(folderId, title, { content, noteDate });
      if (created) {
        handleExpandFolder(folderId);
        setFocusMode(false);
        setActiveNoteId(created.id);
        setActiveView('note');
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    },
    [createNote, flush, handleExpandFolder]
  );

  const handleOpenFirstFolderNote = useCallback(
    (folderId) => {
      handleExpandFolder(folderId);
      const subtreeSet = new Set(getSubtreeFolderIds(folderId, folders));
      const firstNote = notes.find((n) => subtreeSet.has(n.folder_id));
      if (firstNote) {
        if (activeNoteIdRef.current && activeNoteIdRef.current !== firstNote.id) {
          flush();
        }
        setFocusMode(false);
        setActiveNoteId(firstNote.id);
        setActiveView('note');
      } else {
        setSidebarOpen(true);
      }
    },
    [folders, notes, flush, handleExpandFolder]
  );

  const handleOpenSpace = useCallback(
    (folder) => {
      if (!folder) return;
      handleExpandFolder(folder.id);
      const subtreeSet = new Set(getSubtreeFolderIds(folder.id, folders));
      const spaceNotes = notes
        .filter((n) => subtreeSet.has(n.folder_id))
        .sort((a, b) => {
          const ta = String(a.updated_at || a.created_at || '');
          const tb = String(b.updated_at || b.created_at || '');
          return ta < tb ? 1 : ta > tb ? -1 : 0;
        });

      if (spaceNotes.length > 0) {
        if (
          activeNoteIdRef.current &&
          activeNoteIdRef.current !== spaceNotes[0].id
        ) {
          flush();
        }
        setFocusMode(false);
        setActiveNoteId(spaceNotes[0].id);
        setActiveView('note');
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      } else {
        setSidebarOpen(true);
      }
    },
    [folders, notes, flush, handleExpandFolder]
  );

  const handleExportLibraryZip = useCallback(async () => {
    await flush();
    const { count } = exportLibraryAsZip(folders, notes, {
      fallbackTitle: t('common.untitled'),
    });
    showToast({
      message: t('toast.exportedZip', { count }),
      variant: 'info',
    });
  }, [flush, folders, notes, showToast, t]);

  const handleOpenSearchBar = useCallback(() => {
    window.dispatchEvent(new Event('studynotes:open-search'));
  }, []);

  const displayedError =
    actionError ||
    (foldersError ? foldersError.message || t('errors.loadFolders') : '') ||
    (notesError ? notesError.message || t('errors.loadNotes') : '');

  const examBestStats =
    examSession?.mode === 'note'
      ? notes.find((n) => n.id === examSession.noteId)?.exam_stats || null
      : null;

  const trashCount = trashedFolders.length + trashedNotes.length;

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
          activeView: resolvedView,
          todayDueCount: todaySummary.dueCount,
          onSelectHome: handleSelectHome,
          onSelectToday: handleSelectToday,
          onQuickNote: handleCreateQuickNote,
          onToggleExpand: handleToggleExpand,
          onExpandFolder: handleExpandFolder,
          onSelectNote: handleSelectNote,
          onCreateFolder: handleCreateFolder,
          onCreateSubfolder: handleCreateSubfolder,
          onCreateUnitsBatch: handleCreateUnitsBatch,
          onRenameFolder: handleRenameFolder,
          onToggleSpaceType: handleToggleSpaceType,
          onRequestMoveFolder: (folder) =>
            setMoveTargetState({ mode: 'folder', item: folder }),
          onDeleteFolder: handleTrashFolder,
          onCreateNote: handleCreateNote,
          onRenameNote: handleRenameNote,
          onRequestMoveNote: (note) =>
            setMoveTargetState({ mode: 'note', item: note }),
          onDeleteNote: handleTrashNote,
          onStudyFolderFlashcards: handleStudyFolderFlashcards,
          onStartFolderExam: handleStartFolderExam,
          onScanNotes: handleOpenScanModal,
          creatingFolderRequest,
          onClearCreateFolderRequest: () => setCreatingFolderRequest(false),
          selectionMode,
          selectedFolderIds,
          selectedNoteIds,
          bulkBusy,
          onToggleSelectionMode: handleToggleSelectionMode,
          onToggleSelectFolder: handleToggleSelectFolder,
          onToggleSelectNote: handleToggleSelectNote,
          onCtrlSelectFolder: handleCtrlSelectFolder,
          onCtrlSelectNote: handleCtrlSelectNote,
          onBulkMove: () => setMoveTargetState({ mode: 'bulk', item: null }),
          onBulkTrash: handleBulkTrash,
          onCancelSelection: clearSelection,
          trashCount,
          onOpenTrash: () => setTrashModalOpen(true),
          canExportZip: notes.length > 0,
          onExportZip: handleExportLibraryZip,
        }}
        topbarProps={{
          activeNote,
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
            {resolvedView === 'note' && activeNote ? (
              <EditorView
                note={activeNote}
                folderPath={activeFolderPath}
                spaceType={activeSpaceType}
                strictFolderMode={Boolean(strictPrefs?.[activeNote.folder_id])}
                focusMode={effectiveFocusMode}
                quickEditRequest={quickEditRequest}
                onToggleFocusMode={() => setFocusMode((prev) => !prev)}
                onAutoCollapseSidebar={() => setSidebarOpen(false)}
                onChangeTitle={handleChangeTitle}
                onChangeContent={handleChangeContent}
                onChangeDate={handleChangeDate}
                onOpenFlashcards={handleOpenNoteFlashcards}
                onOpenExam={handleOpenNoteExam}
                onStudyCsvBlock={handleStudyCsvBlock}
                onQuickAddCard={() => setQuickAddCardOpen(true)}
                onQuickAddQuestion={() => setQuickAddQuestionOpen(true)}
                onManageCards={() => setManageCardsOpen(true)}
                onOpenHistory={() => setHistoryModalOpen(true)}
                onMoveNote={(note) =>
                  setMoveTargetState({ mode: 'note', item: note })
                }
                onDeleteNote={handleTrashNote}
              />
            ) : resolvedView === 'today' ? (
              <TodayReviewView
                summary={todaySummary}
                studyDays={studyDays}
                hasFolders={folders.length > 0}
                dailyGoal={dailyGoal}
                onChangeDailyGoal={handleChangeDailyGoal}
                onStartTodayReview={handleStartTodayReview}
                onReviewAllCards={handleReviewAllTodayCards}
                onStudyFolder={(item) => handleStudyFolderFlashcards(item.folder)}
                onOpenFirstFolderNote={handleOpenFirstFolderNote}
                onScanNotes={() => handleOpenScanModal(firstStudyFolder?.id || null)}
                onCreateNote={
                  firstStudyFolder
                    ? () => handleCreateNote(firstStudyFolder.id)
                    : null
                }
                onCreateFolder={() => {
                  setSidebarOpen(true);
                  setCreatingFolderRequest(true);
                }}
              />
            ) : (
              <HomeHubView
                folders={folders}
                notes={notes}
                todaySummary={todaySummary}
                dailyGoal={dailyGoal}
                onOpenSearch={handleOpenSearchBar}
                onSelectNote={handleSelectNote}
                onOpenSpace={handleOpenSpace}
                onCreateNoteInSpace={handleCreateNote}
                onStartTodayReview={handleStartTodayReview}
                onOpenToday={handleSelectToday}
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

      <TrashModal
        isOpen={trashModalOpen}
        onClose={() => setTrashModalOpen(false)}
        activeFolders={folders}
        trashedFolders={trashedFolders}
        trashedNotes={trashedNotes}
        suspendEsc={Boolean(confirmState)}
        onRestoreFolder={handleRestoreFolderFromTrash}
        onRestoreNote={handleRestoreNoteFromTrash}
        onDeleteFolderForever={(folder) =>
          setConfirmState({
            type: 'permanentFolder',
            item: folder,
            title: t('confirm.permanentDeleteFolderTitle', { name: folder.name }),
            message: t('confirm.permanentDeleteFolderMsg'),
          })
        }
        onDeleteNoteForever={(note) =>
          setConfirmState({
            type: 'permanentNote',
            item: note,
            title: t('confirm.permanentDeleteNoteTitle', {
              name: note.title || t('common.untitled'),
            }),
            message: t('confirm.permanentDeleteNoteMsg'),
          })
        }
        onEmptyTrash={() =>
          setConfirmState({
            type: 'emptyTrash',
            item: null,
            title: t('confirm.emptyTrashTitle'),
            message: t('confirm.emptyTrashMsg', {
              folders: trashedFolders.length,
              notes: trashedNotes.length,
            }),
          })
        }
      />

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={t('trash.deleteForeverBtn')}
        onConfirm={handleConfirmPermanentDelete}
        onCancel={() => setConfirmState(null)}
      />

      {moveTargetState && (
        <MoveTargetModal
          isOpen
          mode={moveTargetState.mode}
          item={moveTargetState.item}
          bulkSelection={
            moveTargetState.mode === 'bulk' ? normalizedBulkSelection : null
          }
          folders={folders}
          onSelectTarget={handleConfirmMoveTarget}
          onClose={() => setMoveTargetState(null)}
        />
      )}

      {historyModalOpen && activeNote && (
        <NoteHistoryModal
          key={`history-${activeNote.id}-${historyModalOpen}`}
          isOpen
          onClose={() => setHistoryModalOpen(false)}
          note={activeNote}
          onRestoreSnapshot={handleRestoreHistorySnapshot}
        />
      )}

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
          roundSize={flashcardSession.roundSize}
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
        !trashModalOpen &&
        !historyModalOpen &&
        !flashcardSession &&
        !examSession &&
        !manageCardsOpen &&
        !quickAddCardOpen &&
        !quickAddQuestionOpen &&
        !moveTargetState &&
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

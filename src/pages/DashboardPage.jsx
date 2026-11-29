import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useFolders } from '../hooks/useFolders';
import { useNotes } from '../hooks/useNotes';
import { useAutoSave } from '../hooks/useAutoSave';
import AppLayout from '../components/layout/AppLayout';
import EditorView from '../components/editor/EditorView';
import EmptyState from '../components/ui/EmptyState';
import ConfirmModal from '../components/ui/ConfirmModal';
import FlashcardModal from '../components/flashcards/FlashcardModal';
import {
  appendCardToCsvContent,
  extractCsvBlocks,
  parseFlashcardsFromContent,
  parseFlashcardsFromCsv,
} from '../utils/parseFlashcards';

export default function DashboardPage() {
  const { user, signOut } = useAuth();

  const [activeNoteId, setActiveNoteId] = useState(null);
  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [creatingFolderRequest, setCreatingFolderRequest] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [flashcardSession, setFlashcardSession] = useState(null);
  const [actionError, setActionError] = useState('');

  const {
    notes,
    loading: loadingNotes,
    error: notesError,
    createNote,
    renameNote,
    deleteNote,
    removeNotesByFolder,
    addOrUpdateLocalNote,
    updateFlashcardStats,
    updateNoteContentNow,
  } = useNotes(user);

  const handleSeeded = useCallback(
    (createdFolders, welcomeNote) => {
      if (welcomeNote) {
        addOrUpdateLocalNote(welcomeNote);
        setActiveNoteId(welcomeNote.id);
      }
      if (createdFolders?.length > 0) {
        setExpandedFolders(new Set([createdFolders[0].id]));
      }
    },
    [addOrUpdateLocalNote]
  );

  const {
    folders,
    loading: loadingFolders,
    error: foldersError,
    createFolder,
    renameFolder,
    deleteFolder,
  } = useFolders(user, { onSeeded: handleSeeded });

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
      document.title = `${activeNote.title || 'Sin título'} · Mis Apuntes DAW`;
    } else {
      document.title = 'Mis Apuntes DAW';
    }
    return () => {
      document.title = 'Mis Apuntes DAW';
    };
  }, [activeNote]);

  const { saveStatus, scheduleSave, flushPending } = useAutoSave({
    note: activeNote,
    onSaved: addOrUpdateLocalNote,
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

  const handleCreateFolder = async (name) => {
    setActionError('');
    try {
      const created = await createFolder(name);
      if (created) {
        setExpandedFolders((prev) => new Set(prev).add(created.id));
      }
    } catch (err) {
      setActionError(err.message || 'No se pudo crear la carpeta.');
      throw err;
    }
  };

  const handleRenameFolder = async (folderId, newName) => {
    setActionError('');
    try {
      await renameFolder(folderId, newName);
    } catch (err) {
      setActionError(err.message || 'No se pudo renombrar la carpeta.');
      throw err;
    }
  };

  const handleRequestDeleteFolder = (folder) => {
    setConfirmState({
      type: 'folder',
      item: folder,
      title: `Eliminar "${folder.name}"`,
      message:
        'Se eliminará esta carpeta y todos los apuntes que contiene de forma permanente.',
    });
  };

  const handleCreateNote = async (folderId) => {
    setActionError('');
    try {
      const targetFolderId = folderId || folders[0]?.id;
      if (!targetFolderId) return;

      flushPending();
      const created = await createNote(targetFolderId, 'Nuevo apunte');
      if (created) {
        setExpandedFolders((prev) => new Set(prev).add(targetFolderId));
        setActiveNoteId(created.id);
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        }
      }
    } catch (err) {
      setActionError(err.message || 'No se pudo crear el apunte.');
    }
  };

  const handleRenameNote = async (noteId, newTitle) => {
    setActionError('');
    try {
      await renameNote(noteId, newTitle);
    } catch (err) {
      setActionError(err.message || 'No se pudo renombrar el apunte.');
      throw err;
    }
  };

  const handleRequestDeleteNote = (note) => {
    setConfirmState({
      type: 'note',
      item: note,
      title: `Eliminar "${note.title || 'Sin título'}"`,
      message: 'Esta acción eliminará el apunte de forma permanente.',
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
      setActionError(err.message || 'No se pudo completar la eliminación.');
    }
  };

  const handleChangeTitle = useCallback(
    (nextTitle) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const updated = { ...current, title: nextTitle };
      activeNoteRef.current = updated;
      addOrUpdateLocalNote(updated);
      scheduleSave(current.id, nextTitle, current.content ?? '');
    },
    [addOrUpdateLocalNote, scheduleSave]
  );

  const handleChangeContent = useCallback(
    (nextContent) => {
      const current = activeNoteRef.current;
      if (!current) return;
      const updated = { ...current, content: nextContent };
      activeNoteRef.current = updated;
      addOrUpdateLocalNote(updated);
      scheduleSave(current.id, current.title ?? '', nextContent);
    },
    [addOrUpdateLocalNote, scheduleSave]
  );

  const handleSignOut = async () => {
    flushPending();
    await signOut();
  };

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
      title: `Flashcards · ${current.title || 'Sin título'}`,
      initialCards: parseFlashcardsFromContent(current.content || '', current),
      targetBlockRef: null,
    });
  }, []);

  const handleStudyCsvBlock = useCallback((csvText) => {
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
      noteTitle: current.title || 'Sin título',
    }));

    setFlashcardSession({
      sessionKey: `csv-${current.id}-${Date.now()}`,
      mode: 'csv',
      noteId: current.id,
      title: `Mazo CSV · ${current.title || 'Sin título'}`,
      initialCards: blockCards,
      targetBlockRef: matchedIdx >= 0 ? matchedIdx : csvText,
    });
  }, []);

  const handleStudyFolderFlashcards = useCallback(
    (folder) => {
      if (!folder) return;
      const folderNotes = notes.filter((n) => n.folder_id === folder.id);
      const allCards = folderNotes.flatMap((n) =>
        parseFlashcardsFromContent(n.content || '', n)
      );
      setFlashcardSession({
        sessionKey: `folder-${folder.id}-${Date.now()}`,
        mode: 'folder',
        folderId: folder.id,
        title: `${folder.icon ? `${folder.icon} ` : ''}${folder.name} · Flashcards`,
        initialCards: allCards,
        targetBlockRef: null,
      });
    },
    [notes]
  );

  const handleMarkFlashcard = useCallback(
    async (noteId, cardId, status) => {
      try {
        await updateFlashcardStats(noteId, { [cardId]: status });
      } catch (err) {
        setActionError(err.message || 'No se pudo guardar el progreso de la tarjeta.');
      }
    },
    [updateFlashcardStats]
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
        setActionError(err.message || 'No se pudo reiniciar el progreso.');
      }
    },
    [updateFlashcardStats]
  );

  const handleAddFlashcard = useCallback(
    async (targetNoteId, front, back, targetBlockRef) => {
      const targetNote = notes.find((n) => n.id === targetNoteId);
      if (!targetNote) return null;

      const updatedContent = appendCardToCsvContent(
        targetNote.content || '',
        front,
        back,
        targetBlockRef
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

  const displayedError = actionError || foldersError || notesError;

  return (
    <>
      <AppLayout
        userEmail={user?.email}
        userId={user?.id}
        onSignOut={handleSignOut}
        folders={folders}
        notes={notes}
        loadingData={loadingFolders || loadingNotes}
        expandedFolders={expandedFolders}
        activeNote={activeNote}
        activeFolderName={activeFolder?.name}
        saveStatus={saveStatus}
        onToggleExpand={handleToggleExpand}
        onSelectNote={handleSelectNote}
        onCreateFolder={handleCreateFolder}
        onRenameFolder={handleRenameFolder}
        onDeleteFolder={handleRequestDeleteFolder}
        onCreateNote={handleCreateNote}
        onRenameNote={handleRenameNote}
        onDeleteNote={handleRequestDeleteNote}
        onStudyFolderFlashcards={handleStudyFolderFlashcards}
        creatingFolderRequest={creatingFolderRequest}
        onClearCreateFolderRequest={() => setCreatingFolderRequest(false)}
        sidebarOpenExternal={sidebarOpen}
        onSidebarOpenChange={setSidebarOpen}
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
                onOpenFlashcards={handleOpenNoteFlashcards}
                onStudyCsvBlock={handleStudyCsvBlock}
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
    </>
  );
}

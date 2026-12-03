import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toDateInputValue } from '../utils/dates';

const TRASH_RETENTION_DAYS = 30;

function sortByCreatedAsc(items) {
  return [...items].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );
}

function sortByDeletedDesc(items) {
  return [...items].sort(
    (a, b) => new Date(b.deleted_at || 0) - new Date(a.deleted_at || 0)
  );
}

export function useNotes(user, activeNoteIdRef = null) {
  const userId = user?.id;
  const [notes, setNotes] = useState([]);
  const [trashedNotes, setTrashedNotes] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);
  const notesRef = useRef([]);
  const trashedNotesRef = useRef([]);

  const commitActive = useCallback((updater) => {
    setNotes((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      notesRef.current = next;
      return next;
    });
  }, []);

  const commitTrash = useCallback((updater) => {
    setTrashedNotes((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      trashedNotesRef.current = next;
      return next;
    });
  }, []);

  const fetchNotes = useCallback(async () => {
    if (!userId) {
      commitActive([]);
      commitTrash([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const cutoffIso = new Date(
        Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000
      ).toISOString();

      try {
        await supabase
          .from('notes')
          .delete()
          .eq('user_id', userId)
          .lt('deleted_at', cutoffIso);
      } catch {
        // Ignorar errores puntuales de auto-limpieza
      }

      const [activeRes, trashRes] = await Promise.all([
        supabase
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .is('deleted_at', null)
          .order('created_at', { ascending: true }),
        supabase
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false }),
      ]);

      if (activeRes.error) throw activeRes.error;
      if (trashRes.error) throw trashRes.error;

      commitActive(activeRes.data || []);
      commitTrash(trashRes.data || []);
    } catch (err) {
      console.error('Error al cargar notas:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [userId, commitActive, commitTrash]);

  useEffect(() => {
    void Promise.resolve().then(fetchNotes);
  }, [fetchNotes]);

  // Suscripción en tiempo real para mantener apuntes activos y papelera sincronizados
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notes-realtime-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notes',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new;
            if (!row?.id) return;

            if (row.deleted_at) {
              commitActive((prev) => prev.filter((n) => n.id !== row.id));
              commitTrash((prev) => {
                const without = prev.filter((n) => n.id !== row.id);
                return sortByDeletedDesc([row, ...without]);
              });
            } else {
              commitTrash((prev) => prev.filter((n) => n.id !== row.id));
              const isActive = activeNoteIdRef?.current === row.id;
              commitActive((prev) => {
                const exists = prev.some((n) => n.id === row.id);
                if (!exists) {
                  return sortByCreatedAsc([...prev, row]);
                }
                return prev.map((n) => {
                  if (n.id !== row.id) return n;
                  return isActive
                    ? {
                        ...n,
                        flashcard_stats: row.flashcard_stats,
                        exam_stats: row.exam_stats,
                      }
                    : { ...n, ...row };
                });
              });
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (!deletedId) return;
            commitActive((prev) => prev.filter((n) => n.id !== deletedId));
            commitTrash((prev) => prev.filter((n) => n.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, commitActive, commitTrash, activeNoteIdRef]);

  /**
   * Crea un apunte. `options`: { content, noteDate }. La fecha por defecto es hoy.
   */
  const createNote = async (folderId, title, options = {}) => {
    if (!folderId || !userId) return null;

    const { data, error: insertError } = await supabase
      .from('notes')
      .insert({
        user_id: userId,
        folder_id: folderId,
        title: (title || '').trim() || 'Untitled',
        content: options.content ?? '',
        note_date: options.noteDate || toDateInputValue(),
      })
      .select()
      .single();

    if (insertError) throw insertError;

    commitActive((prev) => (prev.some((n) => n.id === data.id) ? prev : [...prev, data]));
    return data;
  };

  const renameNote = async (noteId, newTitle, fallbackTitle = 'Untitled') => {
    const cleanTitle = newTitle.trim() || fallbackTitle;

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({
        title: cleanTitle,
        updated_at: new Date().toISOString(),
      })
      .eq('id', noteId)
      .select()
      .single();

    if (updateError) throw updateError;

    commitActive((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...data } : n)));
    return data;
  };

  const moveNote = async (noteId, targetFolderId) => {
    if (!noteId || !targetFolderId) return null;

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({
        folder_id: targetFolderId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', noteId)
      .select()
      .single();

    if (updateError) throw updateError;

    commitActive((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...data } : n)));
    return data;
  };

  /**
   * Mueve múltiples apuntes a una carpeta destino en una única petición.
   */
  const moveNotes = async (noteIds = [], targetFolderId) => {
    const uniqueIds = Array.from(new Set(noteIds.filter(Boolean)));
    if (uniqueIds.length === 0 || !targetFolderId) return [];

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({
        folder_id: targetFolderId,
        updated_at: new Date().toISOString(),
      })
      .in('id', uniqueIds)
      .is('deleted_at', null)
      .select();

    if (updateError) throw updateError;

    const updatedMap = new Map((data || []).map((n) => [n.id, n]));
    commitActive((prev) => prev.map((n) => (updatedMap.has(n.id) ? { ...n, ...updatedMap.get(n.id) } : n)));
    return data || [];
  };

  /**
   * Restaura el `folder_id` previo de varios apuntes (para Deshacer movimientos en lote).
   */
  const restoreNoteFolders = async (entries = []) => {
    if (!Array.isArray(entries) || entries.length === 0) return;

    const byFolder = new Map();
    for (const { id, folderId } of entries) {
      if (!folderId) continue;
      if (!byFolder.has(folderId)) byFolder.set(folderId, []);
      byFolder.get(folderId).push(id);
    }

    const updatedMap = new Map();
    await Promise.all(
      Array.from(byFolder.entries()).map(async ([folderId, ids]) => {
        const { data, error: updateError } = await supabase
          .from('notes')
          .update({ folder_id: folderId })
          .in('id', ids)
          .select();
        if (updateError) throw updateError;
        for (const n of data || []) {
          updatedMap.set(n.id, n);
        }
      })
    );

    commitActive((prev) => prev.map((n) => (updatedMap.has(n.id) ? { ...n, ...updatedMap.get(n.id) } : n)));
  };

  /**
   * Envía uno o varios apuntes a la papelera marcando `deleted_at`.
   */
  const softDeleteNotes = async (
    noteIds = [],
    deletedAt = new Date().toISOString()
  ) => {
    const uniqueIds = Array.from(new Set(noteIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ deleted_at: deletedAt })
      .in('id', uniqueIds)
      .is('deleted_at', null)
      .select();

    if (updateError) throw updateError;

    const movedRows = data || [];
    const movedIds = new Set(movedRows.map((n) => n.id));
    commitActive((prev) => prev.filter((n) => !movedIds.has(n.id)));
    commitTrash((prev) => {
      const filtered = prev.filter((n) => !movedIds.has(n.id));
      return sortByDeletedDesc([...movedRows, ...filtered]);
    });

    return Array.from(movedIds);
  };

  const deleteNote = async (noteId) => {
    return softDeleteNotes([noteId]);
  };

  /**
   * Marca `deleted_at` en todos los apuntes activos contenidos dentro de un conjunto de carpetas.
   */
  const softDeleteNotesByFolders = async (
    folderIds = [],
    deletedAt = new Date().toISOString()
  ) => {
    const uniqueFolderIds = Array.from(new Set(folderIds.filter(Boolean)));
    if (uniqueFolderIds.length === 0) return [];

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ deleted_at: deletedAt })
      .in('folder_id', uniqueFolderIds)
      .is('deleted_at', null)
      .select();

    if (updateError) throw updateError;

    const movedRows = data || [];
    const movedIds = new Set(movedRows.map((n) => n.id));
    commitActive((prev) => prev.filter((n) => !movedIds.has(n.id)));
    commitTrash((prev) => {
      const filtered = prev.filter((n) => !movedIds.has(n.id));
      return sortByDeletedDesc([...movedRows, ...filtered]);
    });

    return Array.from(movedIds);
  };

  const restoreNotes = async (noteIds = []) => {
    const uniqueIds = Array.from(new Set(noteIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ deleted_at: null })
      .in('id', uniqueIds)
      .select();

    if (updateError) throw updateError;

    const restoredRows = data || [];
    const restoredSet = new Set(restoredRows.map((n) => n.id));
    commitTrash((prev) => prev.filter((n) => !restoredSet.has(n.id)));
    commitActive((prev) => {
      const filtered = prev.filter((n) => !restoredSet.has(n.id));
      return sortByCreatedAsc([...filtered, ...restoredRows]);
    });

    return restoredRows;
  };

  const permanentlyDeleteNotes = async (noteIds = []) => {
    const uniqueIds = Array.from(new Set(noteIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const { error: deleteError } = await supabase
      .from('notes')
      .delete()
      .in('id', uniqueIds);

    if (deleteError) throw deleteError;

    const removed = new Set(uniqueIds);
    commitTrash((prev) => prev.filter((n) => !removed.has(n.id)));
    return uniqueIds;
  };

  const emptyTrashedNotes = async () => {
    if (!userId) return [];
    const existingIds = trashedNotesRef.current.map((n) => n.id);
    if (existingIds.length === 0) return [];

    const { error: deleteError } = await supabase
      .from('notes')
      .delete()
      .eq('user_id', userId)
      .not('deleted_at', 'is', null);

    if (deleteError) throw deleteError;

    commitTrash([]);
    return existingIds;
  };

  const removeNotesByFolder = useCallback(
    (folderId) => {
      commitActive((prev) => prev.filter((n) => n.folder_id !== folderId));
    },
    [commitActive]
  );

  const removeNotesByFolders = useCallback(
    (folderIds) => {
      const idSet = folderIds instanceof Set ? folderIds : new Set(folderIds);
      commitActive((prev) => prev.filter((n) => !idSet.has(n.folder_id)));
    },
    [commitActive]
  );

  const removeTrashedNotesByFolders = useCallback(
    (folderIds) => {
      const idSet = folderIds instanceof Set ? folderIds : new Set(folderIds);
      commitTrash((prev) => prev.filter((n) => !idSet.has(n.folder_id)));
    },
    [commitTrash]
  );

  const addOrUpdateLocalNote = useCallback(
    (note) => {
      if (!note) return;
      commitActive((prev) => {
        const exists = prev.some((n) => n.id === note.id);
        return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [...prev, note];
      });
    },
    [commitActive]
  );

  /**
   * Fusiona campos en la copia local de un apunte (sin tocar Supabase).
   */
  const patchLocalNote = useCallback(
    (noteId, patch) => {
      commitActive((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...patch } : n)));
    },
    [commitActive]
  );

  /**
   * Actualiza una columna JSONB (flashcard_stats / exam_stats) con actualización optimista.
   */
  const updateJsonColumn = useCallback(
    async (noteId, column, updater) => {
      if (!noteId) return null;

      const currentNote = notesRef.current.find((n) => n.id === noteId);
      const currentValue = currentNote?.[column] || {};
      const nextValue =
        typeof updater === 'function' ? updater(currentValue) : { ...currentValue, ...updater };

      commitActive((prev) => prev.map((n) => (n.id === noteId ? { ...n, [column]: nextValue } : n)));

      const { data, error: updateError } = await supabase
        .from('notes')
        .update({ [column]: nextValue })
        .eq('id', noteId)
        .select()
        .single();

      if (updateError) {
        console.error(`Error al guardar ${column}:`, updateError);
        throw updateError;
      }
      return data;
    },
    [commitActive]
  );

  const updateFlashcardStats = useCallback(
    (noteId, updater) => updateJsonColumn(noteId, 'flashcard_stats', updater),
    [updateJsonColumn]
  );

  const updateExamStats = useCallback(
    (noteId, updater) => updateJsonColumn(noteId, 'exam_stats', updater),
    [updateJsonColumn]
  );

  const updateNoteContentNow = useCallback(
    async (noteId, content, extraFields = {}) => {
      if (!noteId) return null;

      const nowIso = new Date().toISOString();
      const patch = { ...extraFields, content, updated_at: nowIso };
      commitActive((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...patch } : n))
      );

      const { data, error: updateError } = await supabase
        .from('notes')
        .update(patch)
        .eq('id', noteId)
        .select()
        .single();

      if (updateError) throw updateError;
      return data;
    },
    [commitActive]
  );

  return {
    notes,
    trashedNotes,
    loading,
    error,
    fetchNotes,
    createNote,
    renameNote,
    moveNote,
    moveNotes,
    restoreNoteFolders,
    deleteNote,
    softDeleteNotes,
    softDeleteNotesByFolders,
    restoreNotes,
    permanentlyDeleteNotes,
    emptyTrashedNotes,
    removeNotesByFolder,
    removeNotesByFolders,
    removeTrashedNotesByFolders,
    addOrUpdateLocalNote,
    patchLocalNote,
    updateFlashcardStats,
    updateExamStats,
    updateNoteContentNow,
  };
}

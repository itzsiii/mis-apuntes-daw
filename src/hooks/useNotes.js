import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toDateInputValue } from '../utils/dates';

export function useNotes(user, activeNoteIdRef = null) {
  const userId = user?.id;
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);
  const notesRef = useRef([]);

  const commit = useCallback((updater) => {
    setNotes((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      notesRef.current = next;
      return next;
    });
  }, []);

  const fetchNotes = useCallback(async () => {
    if (!userId) {
      commit([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (fetchError) throw fetchError;
      commit(data || []);
    } catch (err) {
      console.error('Error al cargar notas:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [userId, commit]);

  useEffect(() => {
    void Promise.resolve().then(fetchNotes);
  }, [fetchNotes]);

  // Suscripción en tiempo real para mantener apuntes sincronizados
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
          if (payload.eventType === 'INSERT') {
            commit((prev) =>
              prev.some((n) => n.id === payload.new.id) ? prev : [...prev, payload.new]
            );
          } else if (payload.eventType === 'UPDATE') {
            // En la nota que se está editando solo sincronizamos las estadísticas,
            // para no pisar lo que el usuario está escribiendo. El resto se sincroniza entero.
            const isActive = activeNoteIdRef?.current === payload.new.id;
            commit((prev) =>
              prev.map((n) => {
                if (n.id !== payload.new.id) return n;
                return isActive
                  ? {
                      ...n,
                      flashcard_stats: payload.new.flashcard_stats,
                      exam_stats: payload.new.exam_stats,
                    }
                  : { ...n, ...payload.new };
              })
            );
          } else if (payload.eventType === 'DELETE') {
            commit((prev) => prev.filter((n) => n.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, commit, activeNoteIdRef]);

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

    commit((prev) => (prev.some((n) => n.id === data.id) ? prev : [...prev, data]));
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

    commit((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...data } : n)));
    return data;
  };

  const deleteNote = async (noteId) => {
    const { error: deleteError } = await supabase
      .from('notes')
      .delete()
      .eq('id', noteId);

    if (deleteError) throw deleteError;

    commit((prev) => prev.filter((n) => n.id !== noteId));
  };

  const removeNotesByFolder = useCallback(
    (folderId) => {
      commit((prev) => prev.filter((n) => n.folder_id !== folderId));
    },
    [commit]
  );

  const addOrUpdateLocalNote = useCallback(
    (note) => {
      if (!note) return;
      commit((prev) => {
        const exists = prev.some((n) => n.id === note.id);
        return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [...prev, note];
      });
    },
    [commit]
  );

  /**
   * Fusiona campos en la copia local de un apunte (sin tocar Supabase).
   */
  const patchLocalNote = useCallback(
    (noteId, patch) => {
      commit((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...patch } : n)));
    },
    [commit]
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

      commit((prev) => prev.map((n) => (n.id === noteId ? { ...n, [column]: nextValue } : n)));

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
    [commit]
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
    async (noteId, content) => {
      if (!noteId) return null;

      const nowIso = new Date().toISOString();
      commit((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, content, updated_at: nowIso } : n))
      );

      const { data, error: updateError } = await supabase
        .from('notes')
        .update({ content, updated_at: nowIso })
        .eq('id', noteId)
        .select()
        .single();

      if (updateError) throw updateError;
      return data;
    },
    [commit]
  );

  return {
    notes,
    loading,
    error,
    fetchNotes,
    createNote,
    renameNote,
    deleteNote,
    removeNotesByFolder,
    addOrUpdateLocalNote,
    patchLocalNote,
    updateFlashcardStats,
    updateExamStats,
    updateNoteContentNow,
  };
}

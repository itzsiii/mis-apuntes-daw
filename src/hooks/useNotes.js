import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useNotes(user) {
  const userId = user?.id;
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);
  const notesRef = useRef([]);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const fetchNotes = useCallback(async () => {
    if (!userId) {
      setNotes([]);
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
      setNotes(data || []);
    } catch (err) {
      console.error('Error al cargar notas:', err);
      setError(err.message || 'Error al cargar los apuntes.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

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
            setNotes((prev) =>
              prev.some((n) => n.id === payload.new.id) ? prev : [...prev, payload.new]
            );
          } else if (payload.eventType === 'UPDATE') {
            setNotes((prev) =>
              prev.map((n) => (n.id === payload.new.id ? payload.new : n))
            );
          } else if (payload.eventType === 'DELETE') {
            setNotes((prev) => prev.filter((n) => n.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const createNote = async (folderId, title = 'Sin título') => {
    if (!folderId || !userId) return null;

    const { data, error: insertError } = await supabase
      .from('notes')
      .insert({
        user_id: userId,
        folder_id: folderId,
        title: title.trim() || 'Sin título',
        content: '',
      })
      .select()
      .single();

    if (insertError) throw insertError;

    setNotes((prev) => (prev.some((n) => n.id === data.id) ? prev : [...prev, data]));
    return data;
  };

  const renameNote = async (noteId, newTitle) => {
    const cleanTitle = newTitle.trim() || 'Sin título';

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

    setNotes((prev) => prev.map((n) => (n.id === noteId ? data : n)));
    return data;
  };

  const deleteNote = async (noteId) => {
    const { error: deleteError } = await supabase
      .from('notes')
      .delete()
      .eq('id', noteId);

    if (deleteError) throw deleteError;

    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const removeNotesByFolder = useCallback((folderId) => {
    setNotes((prev) => prev.filter((n) => n.folder_id !== folderId));
  }, []);

  const addOrUpdateLocalNote = useCallback((note) => {
    if (!note) return;
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      const next = exists
        ? prev.map((n) => (n.id === note.id ? note : n))
        : [...prev, note];
      notesRef.current = next;
      return next;
    });
  }, []);

  const updateFlashcardStats = useCallback(async (noteId, updater) => {
    if (!noteId) return null;

    const currentNote = notesRef.current.find((n) => n.id === noteId);
    const currentStats = currentNote?.flashcard_stats || {};
    const nextStats =
      typeof updater === 'function' ? updater(currentStats) : { ...currentStats, ...updater };

    // Actualización optimista inmediata para ráfagas rápidas con atajos de teclado
    setNotes((prev) => {
      const next = prev.map((n) =>
        n.id === noteId ? { ...n, flashcard_stats: nextStats } : n
      );
      notesRef.current = next;
      return next;
    });

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ flashcard_stats: nextStats })
      .eq('id', noteId)
      .select()
      .single();

    if (updateError) {
      console.error('Error al guardar progreso de flashcards:', updateError);
      throw updateError;
    }

    return data;
  }, []);

  const updateNoteContentNow = useCallback(async (noteId, content) => {
    if (!noteId) return null;

    const nowIso = new Date().toISOString();
    setNotes((prev) => {
      const next = prev.map((n) =>
        n.id === noteId ? { ...n, content, updated_at: nowIso } : n
      );
      notesRef.current = next;
      return next;
    });

    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ content, updated_at: nowIso })
      .eq('id', noteId)
      .select()
      .single();

    if (updateError) throw updateError;
    return data;
  }, []);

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
    updateFlashcardStats,
    updateNoteContentNow,
  };
}

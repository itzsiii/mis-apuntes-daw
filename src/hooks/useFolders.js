import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { INITIAL_FOLDERS, WELCOME_NOTE } from '../utils/seedData';

export function useFolders(user, { onSeeded } = {}) {
  const userId = user?.id;
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);

  // Protege contra doble ejecución en React.StrictMode para no duplicar carpetas semilla
  const seedGuardRef = useRef(new Set());
  const seedingInFlightRef = useRef(false);
  const onSeededRef = useRef(onSeeded);

  useEffect(() => {
    onSeededRef.current = onSeeded;
  }, [onSeeded]);

  const fetchFolders = useCallback(async () => {
    if (!userId) {
      setFolders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('folders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (fetchError) throw fetchError;

      if (
        (!data || data.length === 0) &&
        !seedGuardRef.current.has(userId) &&
        !seedingInFlightRef.current
      ) {
        seedGuardRef.current.add(userId);
        seedingInFlightRef.current = true;

        try {
          const foldersPayload = INITIAL_FOLDERS.map((item) => ({
            user_id: userId,
            name: item.name,
            icon: item.icon,
          }));

          const { data: createdFolders, error: seedFoldersError } = await supabase
            .from('folders')
            .insert(foldersPayload)
            .select();

          if (seedFoldersError) throw seedFoldersError;

          const orderMap = new Map(
            INITIAL_FOLDERS.map((item, idx) => [item.name, idx])
          );
          const sortedFolders = [...(createdFolders || [])].sort(
            (a, b) => (orderMap.get(a.name) ?? 99) - (orderMap.get(b.name) ?? 99)
          );
          setFolders(sortedFolders);

          if (sortedFolders.length > 0) {
            const firstFolder = sortedFolders[0];
            const { data: welcomeNote, error: seedNoteError } = await supabase
              .from('notes')
              .insert({
                user_id: userId,
                folder_id: firstFolder.id,
                title: WELCOME_NOTE.title,
                content: WELCOME_NOTE.content,
              })
              .select()
              .single();

            if (seedNoteError) throw seedNoteError;

            if (onSeededRef.current) {
              onSeededRef.current(sortedFolders, welcomeNote);
            }
          }
        } catch (seedErr) {
          seedGuardRef.current.delete(userId);
          throw seedErr;
        } finally {
          seedingInFlightRef.current = false;
        }
      } else {
        setFolders(data || []);
      }
    } catch (err) {
      console.error('Error al cargar carpetas:', err);
      setError(err.message || 'Error al cargar las carpetas.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void Promise.resolve().then(fetchFolders);
  }, [fetchFolders]);

  // Suscripción en tiempo real para mantener carpetas sincronizadas entre dispositivos
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`folders-realtime-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'folders',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setFolders((prev) => {
              if (prev.some((f) => f.id === payload.new.id)) return prev;
              return [...prev, payload.new].sort(
                (a, b) => new Date(a.created_at) - new Date(b.created_at)
              );
            });
          } else if (payload.eventType === 'UPDATE') {
            setFolders((prev) =>
              prev.map((f) => (f.id === payload.new.id ? payload.new : f))
            );
          } else if (payload.eventType === 'DELETE') {
            setFolders((prev) => prev.filter((f) => f.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const createFolder = async (name, icon = '📁') => {
    const trimmed = name.trim();
    if (!trimmed || !userId) return null;

    const { data, error: insertError } = await supabase
      .from('folders')
      .insert({
        user_id: userId,
        name: trimmed,
        icon,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    setFolders((prev) => (prev.some((f) => f.id === data.id) ? prev : [...prev, data]));
    return data;
  };

  const renameFolder = async (folderId, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return null;

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ name: trimmed })
      .eq('id', folderId)
      .select()
      .single();

    if (updateError) throw updateError;

    setFolders((prev) => prev.map((f) => (f.id === folderId ? data : f)));
    return data;
  };

  const deleteFolder = async (folderId) => {
    const { error: deleteError } = await supabase
      .from('folders')
      .delete()
      .eq('id', folderId);

    if (deleteError) throw deleteError;

    setFolders((prev) => prev.filter((f) => f.id !== folderId));
  };

  return {
    folders,
    loading,
    error,
    fetchFolders,
    createFolder,
    renameFolder,
    deleteFolder,
  };
}

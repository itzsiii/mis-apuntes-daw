import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useFolders(user) {
  const userId = user?.id;
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);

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
      setFolders(data || []);
    } catch (err) {
      console.error('Error al cargar carpetas:', err);
      setError(err);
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
      .insert({ user_id: userId, name: trimmed, icon })
      .select()
      .single();

    if (insertError) throw insertError;

    setFolders((prev) => (prev.some((f) => f.id === data.id) ? prev : [...prev, data]));
    return data;
  };

  /**
   * Crea varias carpetas de una vez conservando el orden recibido ([{ name, icon }]).
   */
  const createFolders = async (items) => {
    if (!userId) return [];
    const payload = items
      .map((item) => ({
        user_id: userId,
        name: (item.name || '').trim(),
        icon: item.icon || '📁',
      }))
      .filter((item) => item.name);
    if (payload.length === 0) return [];

    const { data, error: insertError } = await supabase
      .from('folders')
      .insert(payload)
      .select();

    if (insertError) throw insertError;

    const order = new Map(payload.map((item, idx) => [item.name, idx]));
    const sorted = [...(data || [])].sort(
      (a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99)
    );
    setFolders((prev) => [...prev, ...sorted.filter((f) => !prev.some((p) => p.id === f.id))]);
    return sorted;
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
    createFolders,
    renameFolder,
    deleteFolder,
  };
}

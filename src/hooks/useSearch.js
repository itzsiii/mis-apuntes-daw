import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useSearch(userId, query, delay = 250) {
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const trimmed = query.trim();

  useEffect(() => {
    if (!userId || !trimmed) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        // Escapar comas para no interferir con la sintaxis del filtro .or() de PostgREST
        const safe = trimmed.replace(/,/g, ' ');
        const { data, error } = await supabase
          .from('notes')
          .select('id, folder_id, title, content, updated_at')
          .eq('user_id', userId)
          .is('deleted_at', null)
          .or(`title.ilike.%${safe}%,content.ilike.%${safe}%`)
          .order('updated_at', { ascending: false })
          .limit(20);

        if (error) throw error;
        if (!cancelled) {
          setResults(data || []);
        }
      } catch (err) {
        console.error('Error al buscar apuntes:', err);
        if (!cancelled) {
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [userId, trimmed, delay]);

  if (!userId || !trimmed) {
    return { results: [], searching: false };
  }

  return { results, searching };
}

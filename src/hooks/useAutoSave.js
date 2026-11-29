import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Autoguardado con debounce (1000 ms) de los campos editables de la nota activa
 * (title, content, note_date). Fusiona cambios consecutivos de la misma nota y hace
 * flush si se cambia de nota o se desmonta el editor antes de que expire el temporizador.
 */
export function useAutoSave({ note, onSaved, defaultTitle = 'Untitled', delay = 1000 }) {
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const timerRef = useRef(null);
  const pendingRef = useRef(null); // { noteId, fields: { title?, content?, note_date? } }
  const onSavedRef = useRef(onSaved);
  const defaultTitleRef = useRef(defaultTitle);

  useEffect(() => {
    onSavedRef.current = onSaved;
    defaultTitleRef.current = defaultTitle;
  }, [onSaved, defaultTitle]);

  const performSave = useCallback(async (payload) => {
    if (!payload?.noteId) return;

    setSaveStatus('saving');
    try {
      const update = { ...payload.fields, updated_at: new Date().toISOString() };
      if ('title' in update) {
        update.title = (update.title || '').trim() || defaultTitleRef.current;
      }
      if ('note_date' in update && !update.note_date) {
        update.note_date = null;
      }

      const { data, error } = await supabase
        .from('notes')
        .update(update)
        .eq('id', payload.noteId)
        .select('id, updated_at')
        .single();

      if (error) throw error;

      // Solo marcamos como guardado si no hay otra edición más reciente en cola para la misma nota
      if (!pendingRef.current || pendingRef.current.noteId !== payload.noteId) {
        setSaveStatus('saved');
        if (onSavedRef.current && data) {
          onSavedRef.current(data);
        }
      }
    } catch (err) {
      console.error('Error en autoguardado:', err);
      setSaveStatus('error');
    }
  }, []);

  const flushPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current) {
      const toSave = pendingRef.current;
      pendingRef.current = null;
      performSave(toSave);
    }
  }, [performSave]);

  // Al cambiar de nota, vaciamos cambios pendientes de la anterior y reiniciamos el indicador
  const prevNoteIdRef = useRef(note?.id);
  useEffect(() => {
    if (prevNoteIdRef.current !== note?.id) {
      flushPending();
      prevNoteIdRef.current = note?.id;
      setSaveStatus('idle');
    }
  }, [note?.id, flushPending]);

  // Guardar si se desmonta el editor con cambios pendientes
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pendingRef.current) {
        const toSave = pendingRef.current;
        pendingRef.current = null;
        performSave(toSave);
      }
    };
  }, [performSave]);

  /**
   * Programa el guardado de uno o varios campos: scheduleSave(noteId, { title } | { content } | { note_date }).
   */
  const scheduleSave = useCallback(
    (noteId, fields) => {
      if (!noteId || !fields) return;

      // Si había cambios pendientes de OTRA nota, se guardan ya
      if (pendingRef.current && pendingRef.current.noteId !== noteId) {
        flushPending();
      }

      pendingRef.current = {
        noteId,
        fields: { ...(pendingRef.current?.fields || {}), ...fields },
      };
      setSaveStatus('saving');

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        const toSave = pendingRef.current;
        pendingRef.current = null;
        timerRef.current = null;
        if (toSave) {
          performSave(toSave);
        }
      }, delay);
    },
    [delay, performSave, flushPending]
  );

  return {
    saveStatus,
    scheduleSave,
    flushPending,
  };
}

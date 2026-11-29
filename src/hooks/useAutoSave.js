import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Autoguardado con debounce (1000ms) para título y contenido de la nota activa.
 * Hace flush automático si el usuario cambia de nota antes de que expire el temporizador.
 */
export function useAutoSave({ note, onSaved, delay = 1000 }) {
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const timerRef = useRef(null);
  const pendingRef = useRef(null); // { noteId, title, content }
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  const performSave = useCallback(async (payload) => {
    if (!payload?.noteId) return;

    setSaveStatus('saving');
    try {
      const normalizedTitle = (payload.title || '').trim() || 'Sin título';
      const { data, error } = await supabase
        .from('notes')
        .update({
          title: normalizedTitle,
          content: payload.content ?? '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', payload.noteId)
        .select()
        .single();

      if (error) throw error;

      // Solo marcamos como guardado y notificamos si no hay otra edición más reciente en cola para la misma nota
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

  // Al cambiar de nota, vaciamos cambios pendientes de la nota anterior y reiniciamos el indicador
  const prevNoteIdRef = useRef(note?.id);
  useEffect(() => {
    if (prevNoteIdRef.current !== note?.id) {
      flushPending();
      prevNoteIdRef.current = note?.id;
      setSaveStatus('idle');
    }
  }, [note?.id, flushPending]);

  // Guardar si se cierra/recarga la pestaña o se desmonta el editor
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

  const scheduleSave = useCallback(
    (noteId, title, content) => {
      if (!noteId) return;

      pendingRef.current = { noteId, title, content };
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
    [delay, performSave]
  );

  return {
    saveStatus,
    scheduleSave,
    flushPending,
  };
}

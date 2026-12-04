import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Autoguardado con debounce (1000 ms) de los campos editables de la nota activa
 * (title, content, note_date). Fusiona cambios consecutivos de la misma nota, cancela
 * guardados si la nota se envía a la papelera, informa cambios pendientes por nota y
 * protege contra cierres con `beforeunload`.
 */
export function useAutoSave({ note, onSaved, defaultTitle = 'Untitled', delay = 1000 }) {
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const timerRef = useRef(null);
  const pendingRef = useRef(null); // { noteId, fields: { title?, content?, note_date? } }
  const inFlightCountRef = useRef(0);
  const inFlightByNoteRef = useRef(new Map());
  const canceledNoteIdsRef = useRef(new Set());
  const onSavedRef = useRef(onSaved);
  const defaultTitleRef = useRef(defaultTitle);

  useEffect(() => {
    onSavedRef.current = onSaved;
    defaultTitleRef.current = defaultTitle;
  }, [onSaved, defaultTitle]);

  const syncDirtyFlag = useCallback(() => {
    setHasUnsavedChanges(
      Boolean(pendingRef.current) || inFlightCountRef.current > 0
    );
  }, []);

  /**
   * Indica si `noteId` tiene cambios en cola o guardándose ahora mismo en Supabase.
   */
  const hasPendingSaveForNote = useCallback((noteId) => {
    if (!noteId) return false;
    if (pendingRef.current?.noteId === noteId) return true;
    return (inFlightByNoteRef.current.get(noteId) || 0) > 0;
  }, []);

  const performSave = useCallback(
    async (payload) => {
      if (!payload?.noteId) return;
      if (canceledNoteIdsRef.current.has(payload.noteId)) return;

      const targetNoteId = payload.noteId;
      inFlightCountRef.current += 1;
      inFlightByNoteRef.current.set(
        targetNoteId,
        (inFlightByNoteRef.current.get(targetNoteId) || 0) + 1
      );
      syncDirtyFlag();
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
          .eq('id', targetNoteId)
          .is('deleted_at', null)
          .select('id, updated_at')
          .maybeSingle();

        if (error) throw error;
        if (canceledNoteIdsRef.current.has(targetNoteId)) return;

        // Solo marcamos como guardado si no hay otra edición más reciente en cola para la misma nota
        if (!pendingRef.current || pendingRef.current.noteId !== targetNoteId) {
          setSaveStatus('saved');
          if (onSavedRef.current && data) {
            onSavedRef.current(data, payload.fields);
          }
        }
      } catch (err) {
        console.error('Error en autoguardado:', err);
        setSaveStatus('error');
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        const currentNoteFlight =
          (inFlightByNoteRef.current.get(targetNoteId) || 1) - 1;
        if (currentNoteFlight <= 0) {
          inFlightByNoteRef.current.delete(targetNoteId);
        } else {
          inFlightByNoteRef.current.set(targetNoteId, currentNoteFlight);
        }
        syncDirtyFlag();
      }
    },
    [syncDirtyFlag]
  );

  const flushPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current) {
      const toSave = pendingRef.current;
      pendingRef.current = null;
      syncDirtyFlag();
      return performSave(toSave);
    }
    return Promise.resolve();
  }, [performSave, syncDirtyFlag]);

  /**
   * Cancela cualquier cambio pendiente para evitar autoguardados sobre apuntes enviados a la papelera.
   */
  const cancelPending = useCallback(
    (noteIdsOrNull = null) => {
      const idSet =
        noteIdsOrNull === null
          ? null
          : noteIdsOrNull instanceof Set
            ? noteIdsOrNull
            : new Set(Array.isArray(noteIdsOrNull) ? noteIdsOrNull : [noteIdsOrNull]);

      if (idSet) {
        for (const id of idSet) {
          if (id) canceledNoteIdsRef.current.add(id);
        }
      }

      if (
        pendingRef.current &&
        (idSet === null || idSet.has(pendingRef.current.noteId))
      ) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        pendingRef.current = null;
        setSaveStatus('idle');
      }
      syncDirtyFlag();
    },
    [syncDirtyFlag]
  );

  // Protección antes de cerrar o recargar la pestaña si quedan cambios sin enviar
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (pendingRef.current || inFlightCountRef.current > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Si se abre/restaura un apunte, limpiar su marca de cancelación previa
  useEffect(() => {
    if (note?.id) {
      canceledNoteIdsRef.current.delete(note.id);
    }
  }, [note?.id]);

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
      canceledNoteIdsRef.current.delete(noteId);

      // Si había cambios pendientes de OTRA nota, se guardan ya
      if (pendingRef.current && pendingRef.current.noteId !== noteId) {
        flushPending();
      }

      pendingRef.current = {
        noteId,
        fields: { ...(pendingRef.current?.fields || {}), ...fields },
      };
      syncDirtyFlag();
      setSaveStatus('saving');

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        const toSave = pendingRef.current;
        pendingRef.current = null;
        timerRef.current = null;
        syncDirtyFlag();
        if (toSave) {
          performSave(toSave);
        }
      }, delay);
    },
    [delay, performSave, flushPending, syncDirtyFlag]
  );

  return {
    saveStatus,
    hasUnsavedChanges,
    hasPendingSaveForNote,
    scheduleSave,
    flush: flushPending,
    flushPending,
    cancelPending,
  };
}

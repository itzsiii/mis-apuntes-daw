import { getSubtreeFolderIds } from './folderTree.js';

export const SILENT_SYNC_COOLDOWN_MS = 3000;

export function sortByCreatedAsc(items) {
  return [...items].sort(
    (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0)
  );
}

export function sortByDeletedDesc(items) {
  return [...items].sort(
    (a, b) => new Date(b.deleted_at || 0) - new Date(a.deleted_at || 0)
  );
}

/**
 * Comprueba si procede lanzar una recarga silenciosa respetando cooldown y peticiones activas.
 */
export function canTriggerSilentSync(
  lastSyncMs,
  nowMs,
  inFlight = false,
  cooldownMs = SILENT_SYNC_COOLDOWN_MS
) {
  if (inFlight) return false;
  return nowMs - lastSyncMs >= cooldownMs;
}

/**
 * Aplica un evento Postgres Changes sobre el listado de carpetas activas (sin duplicados).
 */
export function applyFolderActiveRealtime(prev = [], payload) {
  if (!payload) return prev;
  if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
    const row = payload.new;
    if (!row?.id) return prev;
    if (row.deleted_at) {
      return prev.filter((f) => f.id !== row.id);
    }
    const exists = prev.some((f) => f.id === row.id);
    const updated = exists
      ? prev.map((f) => (f.id === row.id ? { ...f, ...row } : f))
      : [...prev, row];
    return sortByCreatedAsc(updated);
  }
  if (payload.eventType === 'DELETE') {
    const deletedId = payload.old?.id;
    if (!deletedId) return prev;
    const removed = new Set(getSubtreeFolderIds(deletedId, prev));
    removed.add(deletedId);
    return prev.filter((f) => !removed.has(f.id));
  }
  return prev;
}

/**
 * Aplica un evento Postgres Changes sobre las carpetas en papelera.
 */
export function applyFolderTrashRealtime(prev = [], payload) {
  if (!payload) return prev;
  if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
    const row = payload.new;
    if (!row?.id) return prev;
    if (!row.deleted_at) {
      return prev.filter((f) => f.id !== row.id);
    }
    const without = prev.filter((f) => f.id !== row.id);
    return sortByDeletedDesc([row, ...without]);
  }
  if (payload.eventType === 'DELETE') {
    const deletedId = payload.old?.id;
    if (!deletedId) return prev;
    const removed = new Set(getSubtreeFolderIds(deletedId, prev));
    removed.add(deletedId);
    return prev.filter((f) => !removed.has(f.id));
  }
  return prev;
}

/**
 * Aplica un evento Postgres Changes sobre los apuntes activos.
 * Si el usuario tiene cambios locales pendientes en `useAutoSave` (`isNoteDirty(id)`),
 * no sobrescribe `title`, `content` ni `note_date` mientras escribe.
 */
export function applyNoteActiveRealtime(
  prev = [],
  payload,
  isNoteDirty = () => false
) {
  if (!payload) return prev;
  if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
    const row = payload.new;
    if (!row?.id) return prev;
    if (row.deleted_at) {
      return prev.filter((n) => n.id !== row.id);
    }
    const existing = prev.find((n) => n.id === row.id);
    if (!existing) {
      return sortByCreatedAsc([...prev, row]);
    }
    const dirty = Boolean(isNoteDirty(row.id));
    return prev.map((n) => {
      if (n.id !== row.id) return n;
      if (dirty) {
        return {
          ...n,
          ...row,
          title: n.title,
          content: n.content,
          note_date: n.note_date,
        };
      }
      return { ...n, ...row };
    });
  }
  if (payload.eventType === 'DELETE') {
    const deletedId = payload.old?.id;
    if (!deletedId) return prev;
    return prev.filter((n) => n.id !== deletedId);
  }
  return prev;
}

/**
 * Aplica un evento Postgres Changes sobre los apuntes en papelera.
 */
export function applyNoteTrashRealtime(prev = [], payload) {
  if (!payload) return prev;
  if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
    const row = payload.new;
    if (!row?.id) return prev;
    if (!row.deleted_at) {
      return prev.filter((n) => n.id !== row.id);
    }
    const without = prev.filter((n) => n.id !== row.id);
    return sortByDeletedDesc([row, ...without]);
  }
  if (payload.eventType === 'DELETE') {
    const deletedId = payload.old?.id;
    if (!deletedId) return prev;
    return prev.filter((n) => n.id !== deletedId);
  }
  return prev;
}

/**
 * Combina una respuesta completa de Supabase con el estado local tras una recarga silenciosa,
 * protegiendo cualquier nota que tenga cambios locales pendientes sin guardar.
 */
export function mergeNotesAfterFetch(
  prevActiveNotes = [],
  serverActiveNotes = [],
  isNoteDirty = () => false
) {
  const prevById = new Map(prevActiveNotes.map((n) => [n.id, n]));
  return sortByCreatedAsc(
    serverActiveNotes.map((row) => {
      const local = prevById.get(row.id);
      if (local && isNoteDirty(row.id)) {
        return {
          ...local,
          ...row,
          title: local.title,
          content: local.content,
          note_date: local.note_date,
        };
      }
      return row;
    })
  );
}

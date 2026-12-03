const HISTORY_STORAGE_PREFIX = 'studynotes-note-history-';
export const MAX_NOTE_SNAPSHOTS = 5;
export const HISTORY_MIN_CHAR_DIFF = 40;
export const HISTORY_MIN_INTERVAL_MS = 5 * 60 * 1000;

function getStorageKey(noteId) {
  return `${HISTORY_STORAGE_PREFIX}${noteId}`;
}

/**
 * Estima la magnitud del cambio en caracteres entre dos textos
 * considerando tanto cambios de longitud como sustituciones del mismo tamaño.
 */
export function computeTextDiffMagnitude(prevText = '', nextText = '') {
  const a = String(prevText ?? '');
  const b = String(nextText ?? '');
  if (a === b) return 0;

  let prefix = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefix < minLen && a.charCodeAt(prefix) === b.charCodeAt(prefix)) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    a.charCodeAt(a.length - 1 - suffix) === b.charCodeAt(b.length - 1 - suffix)
  ) {
    suffix += 1;
  }

  const changedA = a.length - prefix - suffix;
  const changedB = b.length - prefix - suffix;
  return Math.max(changedA, changedB);
}

/**
 * Carga las instantáneas recientes de un apunte desde `localStorage` (más reciente primero).
 */
export function getNoteHistory(noteId) {
  if (!noteId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(noteId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeNoteHistory(noteId, snapshots) {
  if (!noteId || typeof window === 'undefined') return [];
  const trimmed = snapshots.slice(0, MAX_NOTE_SNAPSHOTS);
  try {
    window.localStorage.setItem(getStorageKey(noteId), JSON.stringify(trimmed));
  } catch {
    // Ignorar errores de cuota/almacenamiento
  }
  return trimmed;
}

/**
 * Decide si conviene guardar una nueva instantánea en función de la última guardada.
 */
export function shouldSaveNoteSnapshot(
  latestSnapshot,
  { title = '', content = '' },
  nowMs = Date.now()
) {
  const cleanContent = String(content ?? '');
  const cleanTitle = String(title ?? '');

  if (!latestSnapshot) {
    return cleanContent.trim().length > 0;
  }

  if (
    latestSnapshot.content === cleanContent &&
    latestSnapshot.title === cleanTitle
  ) {
    return false;
  }

  const diffChars = computeTextDiffMagnitude(latestSnapshot.content, cleanContent);
  if (diffChars > HISTORY_MIN_CHAR_DIFF) {
    return true;
  }

  const prevMs = Date.parse(latestSnapshot.savedAt || '');
  if (Number.isFinite(prevMs) && nowMs - prevMs >= HISTORY_MIN_INTERVAL_MS) {
    return true;
  }

  return false;
}

/**
 * Guarda una instantánea local en el historial del apunte si cumple el umbral o si `force` es true.
 */
export function saveNoteSnapshot(
  noteId,
  { title = '', content = '' },
  { force = false, nowMs = Date.now() } = {}
) {
  if (!noteId) return [];
  const existing = getNoteHistory(noteId);
  const latest = existing[0] || null;

  const cleanContent = String(content ?? '');
  const cleanTitle = String(title ?? '');

  if (
    latest &&
    latest.content === cleanContent &&
    latest.title === cleanTitle
  ) {
    return existing;
  }

  if (!force && !shouldSaveNoteSnapshot(latest, { title: cleanTitle, content: cleanContent }, nowMs)) {
    return existing;
  }

  const snapshot = {
    id: `snap_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date(nowMs).toISOString(),
    title: cleanTitle,
    content: cleanContent,
    charCount: cleanContent.length,
  };

  return writeNoteHistory(noteId, [snapshot, ...existing]);
}

export function clearNoteHistory(noteId) {
  if (!noteId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getStorageKey(noteId));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

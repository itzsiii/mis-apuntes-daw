/**
 * Devuelve la fecha local en formato YYYY-MM-DD (válido para <input type="date"> y columnas DATE).
 */
export function toDateInputValue(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Clave de ordenación por fecha de un apunte: note_date (o created_at como respaldo).
 */
export function noteSortKey(note) {
  const raw = note?.note_date || (note?.created_at ? String(note.created_at).slice(0, 10) : '');
  return raw || '0000-00-00';
}

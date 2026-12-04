import { getEffectiveSpaceType, getSubtreeFolderIds } from './folderTree.js';
import { parseFlashcardsFromContent } from './parseFlashcards.js';
import { parseExamFromContent } from './parseExam.js';

const cache = new Map();
const STRICT_STORAGE_KEY = 'studynotes-folder-strict';
const EXPANDED_STORAGE_PREFIX = 'studynotes-expanded-folders';

/**
 * Carga las preferencias de "Modo estricto" por carpeta desde localStorage.
 */
export function loadFolderStrictPrefs() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STRICT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Guarda las preferencias de "Modo estricto" por carpeta en localStorage.
 */
export function saveFolderStrictPrefs(prefs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STRICT_STORAGE_KEY, JSON.stringify(prefs || {}));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/**
 * Carga el conjunto de carpetas desplegadas desde localStorage (`null` si aún no se guardó).
 */
export function loadExpandedFolders(userId) {
  if (typeof window === 'undefined') return null;
  try {
    const key = userId ? `${EXPANDED_STORAGE_PREFIX}-${userId}` : EXPANDED_STORAGE_PREFIX;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : null;
  } catch {
    return null;
  }
}

/**
 * Persiste el estado abierto/cerrado de las carpetas en localStorage.
 */
export function saveExpandedFolders(userId, expandedSet) {
  if (typeof window === 'undefined') return;
  try {
    const key = userId ? `${EXPANDED_STORAGE_PREFIX}-${userId}` : EXPANDED_STORAGE_PREFIX;
    window.localStorage.setItem(key, JSON.stringify(Array.from(expandedSet || [])));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/**
 * Cuenta tarjetas y preguntas manuales de un apunte con caché por id + contenido.
 */
export function getNoteStudyCounts(note) {
  if (!note) return { cards: 0, questions: 0 };
  const content = note.content || '';
  const cached = cache.get(note.id);
  if (cached && cached.content === content) return cached.counts;

  const counts = {
    cards: parseFlashcardsFromContent(content).length,
    questions: parseExamFromContent(content).length,
  };
  cache.set(note.id, { content, counts });
  return counts;
}

/**
 * Devuelve todos los apuntes de una carpeta y sus subcarpetas descendientes sin duplicados.
 */
export function getFolderSubtreeNotes(folderId, allFolders = [], allNotes = []) {
  if (!folderId) return [];
  const activeFolders = allFolders.filter((f) => !f?.deleted_at);
  const subtreeIds = new Set(getSubtreeFolderIds(folderId, activeFolders));
  const seenNoteIds = new Set();
  const result = [];

  for (const note of allNotes) {
    if (!note?.id || note.deleted_at || seenNoteIds.has(note.id)) continue;
    if (subtreeIds.has(note.folder_id)) {
      seenNoteIds.add(note.id);
      result.push(note);
    }
  }
  return result;
}

/**
 * Cuenta tarjetas y preguntas disponibles en una lista de apuntes:
 * - Si hay preguntas manuales, devuelve SOLO las preguntas manuales.
 * - Si hay 0 preguntas manuales y NO está en modo estricto, autogenera desde flashcards si suman >= 4.
 */
export function getFolderStudyCounts(folderNotes, { strict = false } = {}) {
  let cards = 0;
  let manualQuestions = 0;

  for (const note of folderNotes) {
    const c = getNoteStudyCounts(note);
    cards += c.cards;
    manualQuestions += c.questions;
  }

  if (manualQuestions > 0) {
    return { cards, questions: manualQuestions };
  }

  const autoQuestions = !strict && cards >= 4 ? cards : 0;
  return {
    cards,
    questions: autoQuestions,
  };
}

/**
 * Contadores acumulados de tarjetas y preguntas para una carpeta y todos sus descendientes.
 * Los espacios de tipo `'general'` omiten métricas de estudio para mantener un perfil limpio.
 */
export function getFolderSubtreeStudyCounts(
  folderId,
  allFolders = [],
  allNotes = [],
  { strict = false } = {}
) {
  const subtreeNotes = getFolderSubtreeNotes(folderId, allFolders, allNotes);
  if (getEffectiveSpaceType(folderId, allFolders) !== 'study') {
    return {
      notesCount: subtreeNotes.length,
      cards: 0,
      questions: 0,
    };
  }
  return {
    notesCount: subtreeNotes.length,
    ...getFolderStudyCounts(subtreeNotes, { strict }),
  };
}

function getRawNoteDate(note) {
  const raw = note?.note_date;
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 10) : '';
}

function compareTitle(a, b) {
  return String(a?.title || '').localeCompare(String(b?.title || ''), undefined, {
    sensitivity: 'base',
  });
}

function compareCreatedAsc(a, b) {
  const ca = String(a?.created_at || '');
  const cb = String(b?.created_at || '');
  if (ca !== cb) return ca < cb ? -1 : 1;
  return compareTitle(a, b);
}

/**
 * Ordena los apuntes de una carpeta.
 * Modos:
 * - 'date-asc' (por defecto): note_date ascendente (antiguo -> reciente), empates por created_at ascendente y title alfabético; sin fecha al final por created_at ascendente.
 * - 'date-desc' (o legado 'date'): note_date descendente (reciente -> antiguo); sin fecha al final.
 * - 'manual': orden de creación (created_at ascendente).
 */
export function sortNotes(notes = [], mode = 'date-asc') {
  const resolvedMode =
    !mode || mode === 'date-asc'
      ? 'date-asc'
      : mode === 'date' || mode === 'date-desc'
        ? 'date-desc'
        : mode;

  if (resolvedMode === 'manual') {
    return [...notes].sort(compareCreatedAsc);
  }

  const isDesc = resolvedMode === 'date-desc';

  return [...notes].sort((a, b) => {
    const da = getRawNoteDate(a);
    const db = getRawNoteDate(b);

    if (da && !db) return -1;
    if (!da && db) return 1;

    if (da && db && da !== db) {
      return isDesc ? (da > db ? -1 : 1) : da < db ? -1 : 1;
    }

    const ca = String(a?.created_at || '');
    const cb = String(b?.created_at || '');
    if (ca !== cb) {
      return isDesc ? (ca > cb ? -1 : 1) : ca < cb ? -1 : 1;
    }

    return compareTitle(a, b);
  });
}

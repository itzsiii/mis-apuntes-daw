import { noteSortKey } from './dates.js';
import { parseFlashcardsFromContent } from './parseFlashcards.js';
import { parseExamFromContent } from './parseExam.js';

const cache = new Map();
const STRICT_STORAGE_KEY = 'studynotes-folder-strict';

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
 * Cuenta tarjetas y preguntas disponibles en una carpeta:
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

export function sortNotes(notes, mode) {
  if (mode !== 'date') return notes;
  return [...notes].sort((a, b) => {
    const ka = noteSortKey(a);
    const kb = noteSortKey(b);
    if (ka !== kb) return ka < kb ? 1 : -1;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

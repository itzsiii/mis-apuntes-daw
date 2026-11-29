import { noteSortKey } from './dates';
import { parseFlashcardsFromContent } from './parseFlashcards';
import { parseExamFromContent } from './parseExam';

const cache = new Map();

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
 * Cuenta tarjetas y preguntas disponibles en una carpeta (incluye simulacro automático si hay >= 4 tarjetas).
 */
export function getFolderStudyCounts(folderNotes) {
  let cards = 0;
  let manualQuestions = 0;
  let cardsWithoutExam = 0;

  for (const note of folderNotes) {
    const c = getNoteStudyCounts(note);
    cards += c.cards;
    if (c.questions > 0) {
      manualQuestions += c.questions;
    } else {
      cardsWithoutExam += c.cards;
    }
  }

  const autoQuestions = cardsWithoutExam >= 4 ? cardsWithoutExam : 0;
  return {
    cards,
    questions: manualQuestions + autoQuestions,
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

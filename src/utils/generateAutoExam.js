import { parseExamFromContent } from './parseExam.js';
import { parseFlashcardsFromContent } from './parseFlashcards.js';
import { hashText } from './hash.js';

function shuffleCopy(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

/**
 * Genera preguntas tipo test (A-D) automáticamente a partir de un mazo de flashcards.
 * Requiere al menos 4 tarjetas para disponer de 3 distractores distintos.
 */
export function generateAutoExamFromCards(cards, lang = 'es') {
  if (!Array.isArray(cards) || cards.length < 4) return [];

  const isEn = lang === 'en';
  const questions = [];

  cards.forEach((card, index) => {
    const askConcept = index % 2 === 0;
    const correctText = askConcept ? card.front : card.back;

    // Recopilar distractores únicos de las demás tarjetas
    const pool = [];
    const seenTexts = new Set([correctText.toLowerCase()]);

    for (const other of shuffleCopy(cards)) {
      if (other.id === card.id && other.noteId === card.noteId) continue;
      const candidate = askConcept ? other.front : other.back;
      const key = candidate.toLowerCase();
      if (!candidate || seenTexts.has(key)) continue;
      seenTexts.add(key);
      pool.push(candidate);
      if (pool.length === 3) break;
    }

    if (pool.length < 3) return;

    const mixedChoices = shuffleCopy([
      { text: correctText, isCorrect: true },
      ...pool.map((text) => ({ text, isCorrect: false })),
    ]);

    const options = mixedChoices.map((choice, optIdx) => ({
      key: OPTION_KEYS[optIdx],
      text: choice.text,
    }));

    const correctOpt = options[mixedChoices.findIndex((c) => c.isCorrect)];
    const questionText = askConcept
      ? isEn
        ? `What matches: **${card.back}**?`
        : `¿Qué corresponde a: **${card.back}**?`
      : isEn
        ? `What does **${card.front}** mean or do?`
        : `¿Qué significa o hace **${card.front}**?`;

    questions.push({
      id: `auto_${hashText(`${card.id}\u0000${askConcept}`)}`,
      number: index + 1,
      question: questionText,
      options,
      correct: correctOpt.key,
      explanation: `**${card.front}**: ${card.back}`,
      noteId: card.noteId,
      noteTitle: card.noteTitle,
      isAuto: true,
    });
  });

  return questions;
}

/**
 * Devuelve las preguntas de examen de un apunte:
 * - Si tiene preguntas manuales, usa esas.
 * - Si no tiene preguntas manuales pero tiene >= 4 flashcards, las genera automáticamente.
 */
export function getExamQuestionsForNote(note, lang = 'es') {
  if (!note) return { questions: [], isAuto: false };
  const manual = parseExamFromContent(note.content || '', note);
  if (manual.length > 0) {
    return { questions: manual, isAuto: false };
  }
  const cards = parseFlashcardsFromContent(note.content || '', note);
  if (cards.length >= 4) {
    return { questions: generateAutoExamFromCards(cards, lang), isAuto: true };
  }
  return { questions: [], isAuto: false };
}

/**
 * Recopila preguntas para el "Simulacro de asignatura" de una carpeta completa:
 * combina preguntas manuales de notas que las tengan + preguntas autogeneradas
 * con el conjunto de flashcards de las notas sin examen manual (si suman >= 4).
 */
export function getExamQuestionsForNotes(notes, lang = 'es') {
  if (!Array.isArray(notes) || notes.length === 0) return [];

  const manualQuestions = [];
  const cardsFromNotesWithoutExam = [];

  for (const note of notes) {
    const manual = parseExamFromContent(note.content || '', note);
    if (manual.length > 0) {
      manualQuestions.push(...manual);
    } else {
      cardsFromNotesWithoutExam.push(...parseFlashcardsFromContent(note.content || '', note));
    }
  }

  const autoQuestions =
    cardsFromNotesWithoutExam.length >= 4
      ? generateAutoExamFromCards(cardsFromNotesWithoutExam, lang)
      : [];

  return [...manualQuestions, ...autoQuestions];
}

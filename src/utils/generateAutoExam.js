import { hasExamSection, parseExamFromContent } from './parseExam.js';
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
const SIMILAR_LENGTH_POOL_SIZE = 6;

/**
 * Elige 3 distractores priorizando candidatas con longitud similar a la respuesta
 * correcta (subconjunto de las ~6 más parecidas en caracteres, elegidas al azar).
 */
export function selectSmartDistractors(card, cards, askConcept) {
  const correctText = (askConcept ? card.front : card.back).trim();
  const seenTexts = new Set([correctText.toLowerCase()]);
  const candidates = [];

  for (const other of shuffleCopy(cards)) {
    if (other.id === card.id && other.noteId === card.noteId) continue;
    const candidate = (askConcept ? other.front : other.back).trim();
    const key = candidate.toLowerCase();
    if (!candidate || seenTexts.has(key)) continue;
    seenTexts.add(key);
    candidates.push(candidate);
  }

  if (candidates.length < 3) return null;
  if (candidates.length === 3) {
    return candidates;
  }

  const targetLen = correctText.length;
  // Barajado previo ya aplicado: desempates de distancia quedan aleatorizados
  candidates.sort(
    (a, b) => Math.abs(a.length - targetLen) - Math.abs(b.length - targetLen)
  );

  const closestPool = candidates.slice(
    0,
    Math.min(SIMILAR_LENGTH_POOL_SIZE, candidates.length)
  );
  return shuffleCopy(closestPool).slice(0, 3);
}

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
    const correctText = (askConcept ? card.front : card.back).trim();

    const pool = selectSmartDistractors(card, cards, askConcept);
    if (!pool || pool.length < 3) return;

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
      cardId: card.id,
      ...(card.legacyId ? { cardLegacyId: card.legacyId } : {}),
      isAuto: true,
    });
  });

  return questions;
}

/**
 * Devuelve las preguntas de examen de un apunte:
 * - Prioridad estricta: si tiene sección de Simulador de Examen manual o >= 1 pregunta manual,
 *   usa EXCLUSIVAMENTE esas preguntas manuales y no ejecuta generateAutoExam.
 * - Si no tiene examen manual y no está en modo estricto, genera desde flashcards si hay >= 4.
 */
export function getExamQuestionsForNote(note, lang = 'es', { strict = false } = {}) {
  if (!note) return { questions: [], isAuto: false };
  const content = note.content || '';
  const manual = parseExamFromContent(content, note);
  if (manual.length > 0 || hasExamSection(content)) {
    return { questions: manual, isAuto: false };
  }
  if (strict) {
    return { questions: [], isAuto: false };
  }
  const cards = parseFlashcardsFromContent(content, note);
  if (cards.length >= 4) {
    return { questions: generateAutoExamFromCards(cards, lang), isAuto: true };
  }
  return { questions: [], isAuto: false };
}

/**
 * Recopila preguntas para el "Simulacro de asignatura" de una carpeta completa:
 * - Si las notas de la carpeta tienen preguntas manuales, usa SOLO esas preguntas manuales.
 * - Solo recurre a generateAutoExam cuando la carpeta tiene 0 preguntas manuales (y no está en modo estricto).
 */
export function getExamQuestionsForNotes(notes, lang = 'es', { strict = false } = {}) {
  if (!Array.isArray(notes) || notes.length === 0) return [];

  const manualQuestions = [];
  for (const note of notes) {
    const manual = parseExamFromContent(note.content || '', note);
    if (manual.length > 0) {
      manualQuestions.push(...manual);
    }
  }

  if (manualQuestions.length > 0) {
    return manualQuestions;
  }

  if (strict) {
    return [];
  }

  const allCards = notes.flatMap((note) =>
    parseFlashcardsFromContent(note.content || '', note)
  );
  return allCards.length >= 4 ? generateAutoExamFromCards(allCards, lang) : [];
}

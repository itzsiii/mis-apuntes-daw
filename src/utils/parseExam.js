import { hashText } from './hash.js';

const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const FENCE_RE = /^\s{0,3}(`{3,}|~{3,})/;
const HORIZONTAL_RULE_RE = /^\s*(?:[-*_]\s*){3,}$/;

const EXAM_TITLE_RE =
  /(?:simulador\s+de\s+examen|simulacro\s+de\s+examen|autoevaluaci[oó]n|exam\s+simulator|practice\s+exam|\bquiz\b)/i;

const ANSWERS_HEADING_RE =
  /^#{1,6}\s+.*(?:respuestas?\s+correctas?(?:\s+del\s+(?:simulador|examen))?|correct\s+answers?)/i;

const ANSWERS_BOLD_RE =
  /^\s*(?:[-*+]\s+)?[^\p{L}\p{N}\n]*(?:\*\*|__)?\s*[^\p{L}\p{N}\n]*(?:respuestas?\s+correctas?(?:\s+del\s+(?:simulador|examen))?|correct\s+answers?(?:\s+(?:of|for)\s+(?:the\s+)?(?:exam|simulator))?)\s*:?\s*(?:\*\*|__)?\s*:?\s*$/iu;

const QUESTION_START_RE =
  /^\s*(?:[-*+]\s+)?(?:#{1,6}\s*)?(?:\*\*|__)?\s*(?:Pregunta|Question)\s+(\d+)\s*(?:\*\*|__)?\s*[.:)\-–—]*\s*(?:\*\*|__)?\s*(.*)$/iu;

const OPTION_RE =
  /^\s*(?:[-*+]\s+)?(?:\*\*|__)?\(?([A-Da-d])(?:\*\*|__)?[.):](?:\*\*|__)?\s+(.*)$/u;

const ANSWER_RE =
  /^\s*(?:[-*+]\s+)?(?:\*\*|__)?\s*(?:(?:Pregunta|Respuesta|Question|Answer)\s*)?(\d+)\s*(?:\*\*|__)?\s*[:.\-–—)]\s*(?:\*\*|__)?\s*\(?([A-Da-d])\)?(?![\p{L}\p{N}])(?:\*\*|__|\s)*[.:\-–—)]*(?:\*\*|__)?\s*(.*)$/iu;

function analyzeLines(lines) {
  let fence = null;
  return lines.map((line) => {
    const fenceMatch = FENCE_RE.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence.char && fenceMatch[1].length >= fence.len) {
        fence = null;
      }
      return { inFence: true, isHeading: false, level: 0, kind: null };
    }
    if (fenceMatch) {
      fence = { char: fenceMatch[1][0], len: fenceMatch[1].length };
      return { inFence: true, isHeading: false, level: 0, kind: null };
    }

    const heading = HEADING_RE.exec(line);
    if (heading) {
      let kind = null;
      if (ANSWERS_HEADING_RE.test(line)) kind = 'answers';
      else if (EXAM_TITLE_RE.test(heading[2])) kind = 'exam';
      return {
        inFence: false,
        isHeading: true,
        level: heading[1].length,
        kind,
      };
    }

    if (ANSWERS_BOLD_RE.test(line)) {
      return { inFence: false, isHeading: false, level: 6, kind: 'answers' };
    }

    return { inFence: false, isHeading: false, level: 0, kind: null };
  });
}

function findNextHeadingEnd(meta, startIdx) {
  for (let k = startIdx + 1; k < meta.length; k += 1) {
    if (meta[k].isHeading && meta[k].kind !== 'answers') return k;
  }
  return meta.length;
}

function parseQuestionsBlock(lines, meta, from, to) {
  const questions = [];
  let current = null;
  let lastOption = null;

  const flush = () => {
    if (current) questions.push(current);
    current = null;
    lastOption = null;
  };

  for (let i = from; i < to; i += 1) {
    const line = lines[i];
    const inFence = meta[i].inFence;

    if (!inFence && HORIZONTAL_RULE_RE.test(line)) {
      lastOption = null;
      continue;
    }

    if (!inFence) {
      const q = QUESTION_START_RE.exec(line);
      if (q) {
        flush();
        current = { number: Number(q[1]), stemLines: [], options: [] };
        if (q[2] && q[2].trim()) current.stemLines.push(q[2].trim());
        continue;
      }
    }

    if (!current) continue;

    if (!inFence) {
      const o = OPTION_RE.exec(line);
      if (o) {
        lastOption = { key: o[1].toUpperCase(), text: o[2].trim() };
        current.options.push(lastOption);
        continue;
      }
      if (lastOption && !line.trim()) {
        lastOption = null;
        continue;
      }
    }

    if (lastOption && line.trim()) {
      lastOption.text += `\n${line.trim()}`;
    } else if (current.options.length === 0) {
      current.stemLines.push(line);
    }
  }
  flush();
  return questions;
}

function parseAnswersBlock(lines, meta, from, to) {
  const answers = new Map();
  let current = null;

  for (let i = from; i < to; i += 1) {
    if (!meta[i].inFence && HORIZONTAL_RULE_RE.test(lines[i])) {
      current = null;
      continue;
    }
    if (meta[i].inFence) {
      if (current) current.explanationLines.push(lines[i]);
      continue;
    }
    const match = ANSWER_RE.exec(lines[i]);
    if (match) {
      const number = Number(match[1]);
      if (!answers.has(number)) {
        current = {
          number,
          correct: match[2].toUpperCase(),
          explanationLines: match[3] && match[3].trim() ? [match[3].trim()] : [],
        };
        answers.set(number, current);
      } else {
        current = null;
      }
      continue;
    }
    if (current && lines[i].trim()) {
      current.explanationLines.push(lines[i]);
    }
  }
  return answers;
}

/**
 * Comprueba si el apunte contiene una sección explícita de Simulador de Examen.
 */
export function hasExamSection(content) {
  if (!content || typeof content !== 'string') return false;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  return analyzeLines(lines).some((m) => m.kind === 'exam');
}

/**
 * Extrae preguntas de examen de cualquier sección reconocida (Simulador/Simulacro de Examen,
 * Autoevaluación, Exam Simulator, Practice Exam, Quiz) con sus respuestas correctas.
 */
export function parseExamFromContent(content, noteMeta = null) {
  if (!content || typeof content !== 'string') return [];

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const meta = analyzeLines(lines);
  const result = [];
  const seenIds = new Set();

  for (let i = 0; i < lines.length; i += 1) {
    if (meta[i].kind !== 'exam') continue;

    let questionsEnd = lines.length;
    let answersStart = -1;

    for (let j = i + 1; j < lines.length; j += 1) {
      if (meta[j].kind === 'answers') {
        answersStart = j;
        questionsEnd = j;
        break;
      }
      if (meta[j].isHeading) {
        questionsEnd = j;
        break;
      }
    }

    if (answersStart === -1) continue;

    const answersEnd = findNextHeadingEnd(meta, answersStart);
    const rawQuestions = parseQuestionsBlock(lines, meta, i + 1, questionsEnd);
    const answers = parseAnswersBlock(lines, meta, answersStart + 1, answersEnd);

    rawQuestions.forEach((raw, index) => {
      const answer = answers.get(raw.number) ?? answers.get(index + 1);
      const question = raw.stemLines.join('\n').trim();
      if (!answer || raw.options.length < 2 || !question) return;
      if (!raw.options.some((o) => o.key === answer.correct)) return;

      const baseId = `ex_${hashText(`${question}\u0000${raw.options.map((o) => o.text).join('|')}`)}`;
      let id = baseId;
      let suffix = 1;
      while (seenIds.has(id)) {
        id = `${baseId}_${suffix}`;
        suffix += 1;
      }
      seenIds.add(id);

      const item = {
        id,
        number: raw.number,
        question,
        options: raw.options,
        correct: answer.correct,
        explanation: answer.explanationLines.join('\n').trim(),
      };
      result.push(
        noteMeta
          ? { ...item, noteId: noteMeta.id, noteTitle: noteMeta.title || '' }
          : item
      );
    });
  }

  return result;
}

/**
 * Elimina únicamente las soluciones ("Respuestas Correctas" / "Correct Answers").
 */
export function stripExamAnswers(content) {
  if (!content) return content;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const meta = analyzeLines(lines);
  const out = [];

  for (let i = 0; i < lines.length; i += 1) {
    if (meta[i].kind === 'answers') {
      i = findNextHeadingEnd(meta, i) - 1;
      continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n');
}

/**
 * Elimina por completo las secciones de Simulador de Examen + Respuestas para mostrar la
 * tarjeta visual interactiva en modo lectura limpia, deteniéndose justo ante el siguiente encabezado.
 */
export function stripExamSections(content) {
  if (!content) return content;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const meta = analyzeLines(lines);
  const out = [];

  for (let i = 0; i < lines.length; i += 1) {
    if (meta[i].kind === 'exam' || meta[i].kind === 'answers') {
      i = findNextHeadingEnd(meta, i) - 1;
      continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function hasExamAnswers(content) {
  if (!content) return false;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  return analyzeLines(lines).some((m) => m.kind === 'answers');
}

export function mergeExamStats(prev, correct, total, nowIso = new Date().toISOString()) {
  const previous = prev && typeof prev === 'object' ? prev : {};
  const attempts = (Number(previous.attempts) || 0) + 1;
  const prevTotal = Number(previous.total) || 0;
  const prevBest = Number(previous.bestScore) || 0;
  const prevRatio = prevTotal > 0 ? prevBest / prevTotal : -1;
  const newRatio = total > 0 ? correct / total : 0;
  const isRecord = newRatio >= prevRatio;

  return {
    bestScore: isRecord ? correct : prevBest,
    total: isRecord ? total : prevTotal,
    attempts,
    lastPlayed: nowIso,
  };
}

/**
 * Añade una pregunta de examen (enunciado, A-D, respuesta correcta y explicación opcional)
 * a la sección de Simulador de Examen del apunte, creándola si no existe todavía.
 */
export function appendExamQuestionToContent(
  markdownContent,
  { question, options, correct, explanation },
  lang = 'es'
) {
  const safeContent = markdownContent ?? '';
  const isEn = lang === 'en';
  const qWord = isEn ? 'Question' : 'Pregunta';
  const examHeading = isEn ? '### 📝 Exam Simulator' : '### 📝 Simulador de Examen';
  const answersHeading = isEn ? '**✅ Correct Answers:**' : '**✅ Respuestas Correctas:**';

  const existing = parseExamFromContent(safeContent);
  const nextNumber =
    existing.length > 0
      ? Math.max(...existing.map((q) => Number(q.number) || 0)) + 1
      : 1;

  const cleanOptions = ['A', 'B', 'C', 'D'].map((key) => {
    const optText = String(options?.[key] ?? '').trim();
    return `* **${key})** ${optText}`;
  });

  const questionBlock = [
    `**${qWord} ${nextNumber}:** ${String(question).trim()}`,
    ...cleanOptions,
  ].join('\n');

  const answerLine = `- ${qWord} ${nextNumber}: ${String(correct).toUpperCase()}.${
    explanation?.trim() ? ` ${explanation.trim()}` : ''
  }`;

  const lines = safeContent.replace(/\r\n/g, '\n').split('\n');
  const meta = analyzeLines(lines);

  const examIdx = meta.findIndex((m) => m.kind === 'exam');
  const answersIdx = meta.findIndex((m) => m.kind === 'answers');

  // Si ya existen ambas secciones, insertamos la pregunta antes de respuestas y la solución al final de respuestas
  if (examIdx !== -1 && answersIdx !== -1 && answersIdx > examIdx) {
    const answersEnd = findNextHeadingEnd(meta, answersIdx);

    const beforeAnswers = lines.slice(0, answersIdx);
    while (beforeAnswers.length > 0 && beforeAnswers[beforeAnswers.length - 1].trim() === '') {
      beforeAnswers.pop();
    }

    const answersBody = lines.slice(answersIdx, answersEnd);
    while (answersBody.length > 0 && answersBody[answersBody.length - 1].trim() === '') {
      answersBody.pop();
    }

    const afterAnswers = lines.slice(answersEnd);

    const combined = [
      ...beforeAnswers,
      '',
      questionBlock,
      '',
      ...answersBody,
      answerLine,
      ...(afterAnswers.length > 0 ? ['', ...afterAnswers] : []),
    ];
    return `${combined.join('\n').trimEnd()}\n`;
  }

  // Si no existía sección de examen, la creamos al final del apunte
  const separator = safeContent.trim().length > 0 ? '\n\n' : '';
  return `${safeContent.trimEnd()}${separator}${examHeading}\n\n${questionBlock}\n\n${answersHeading}\n${answerLine}\n`;
}

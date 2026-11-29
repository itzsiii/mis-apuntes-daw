import { toDateInputValue } from './dates.js';
import { normalizeForHash } from './hash.js';
import { parseFlashcardsFromContent } from './parseFlashcards.js';

export const LEITNER_INTERVALS = {
  1: 1,
  2: 3,
  3: 7,
  4: 21,
};

const DATE_YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ACTIVITY_STORAGE_PREFIX = 'studynotes-activity-';

/**
 * Suma `days` días a una fecha local YYYY-MM-DD.
 */
export function addDaysToDateStr(dateStr, days) {
  const match = DATE_YMD_RE.exec(String(dateStr || ''));
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  base.setDate(base.getDate() + days);
  return toDateInputValue(base);
}

function clampBox(box) {
  const num = Number(box);
  if (!Number.isFinite(num)) return 1;
  return Math.min(4, Math.max(1, Math.round(num)));
}

/**
 * Convierte cualquier entrada de `flashcard_stats` (antigua string o nueva Leitner)
 * al formato unificado `{ box: 1..4, nextReview: 'YYYY-MM-DD', lastReviewed: 'YYYY-MM-DD' | null }`.
 */
export function normalizeCardStat(
  rawStat,
  legacyRefDate = null,
  fallbackToday = toDateInputValue()
) {
  if (!rawStat) return null;

  if (typeof rawStat === 'string') {
    if (rawStat === 'mastered') {
      const ref = DATE_YMD_RE.test(String(legacyRefDate || ''))
        ? legacyRefDate
        : fallbackToday;
      return {
        box: 3,
        nextReview: addDaysToDateStr(ref, LEITNER_INTERVALS[3]),
        lastReviewed: DATE_YMD_RE.test(String(legacyRefDate || '')) ? legacyRefDate : null,
      };
    }
    if (rawStat === 'review') {
      return {
        box: 1,
        nextReview: fallbackToday,
        lastReviewed: DATE_YMD_RE.test(String(legacyRefDate || '')) ? legacyRefDate : null,
      };
    }
    return null;
  }

  if (typeof rawStat === 'object') {
    const box = clampBox(rawStat.box);
    const nextReview = DATE_YMD_RE.test(String(rawStat.nextReview || ''))
      ? rawStat.nextReview
      : addDaysToDateStr(fallbackToday, LEITNER_INTERVALS[box]);
    const lastReviewed = DATE_YMD_RE.test(String(rawStat.lastReviewed || ''))
      ? rawStat.lastReviewed
      : null;

    return { box, nextReview, lastReviewed };
  }

  return null;
}

/**
 * Lee y normaliza el progreso de una tarjeta (con respaldo por legacyId si existía antes).
 */
export function getCardStat(
  noteStats,
  card,
  noteRefDate = null,
  today = toDateInputValue()
) {
  if (!noteStats || !card) return null;
  const direct = noteStats[card.id];
  if (direct !== undefined && direct !== null) {
    return normalizeCardStat(direct, noteRefDate, today);
  }
  if (card.legacyId && noteStats[card.legacyId] !== undefined && noteStats[card.legacyId] !== null) {
    return normalizeCardStat(noteStats[card.legacyId], noteRefDate, today);
  }
  return null;
}

/**
 * Normaliza todo el diccionario `flashcard_stats` de un apunte de forma transparente.
 */
export function normalizeNoteStatsMap(
  rawStats = {},
  legacyRefDate = null,
  today = toDateInputValue()
) {
  if (!rawStats || typeof rawStats !== 'object') return {};
  const normalized = {};
  for (const [id, entry] of Object.entries(rawStats)) {
    const stat = normalizeCardStat(entry, legacyRefDate, today);
    if (stat) {
      normalized[id] = stat;
    }
  }
  return normalized;
}

/**
 * Determina si una tarjeta toca repasarse hoy (nunca vista o nextReview <= hoy).
 */
export function isCardDue(stat, today = toDateInputValue()) {
  if (!stat || !stat.nextReview) return true;
  return stat.nextReview <= today;
}

/**
 * Determina si una tarjeta está al día (programada para el futuro).
 */
export function isCardUpToDate(stat, today = toDateInputValue()) {
  return !isCardDue(stat, today);
}

/**
 * Calcula el nuevo estado Leitner al marcar una tarjeta:
 * - "mastered" ("Me la sé"): sube 1 caja (máx. 4) y calcula `nextReview` (1/3/7/21 días).
 * - "review" ("Repasar otra vez"): baja a Caja 1 con `nextReview = hoy`.
 */
export function computeNextCardStat(
  currentRawStat,
  outcome,
  today = toDateInputValue(),
  legacyRefDate = null
) {
  if (outcome === 'review') {
    return {
      box: 1,
      nextReview: today,
      lastReviewed: today,
    };
  }

  const existing = normalizeCardStat(currentRawStat, legacyRefDate, today);
  const currentBox = existing ? existing.box : 0;
  const nextBox = Math.min(4, currentBox + 1);
  const intervalDays = LEITNER_INTERVALS[nextBox] || 1;

  return {
    box: nextBox,
    nextReview: addDaysToDateStr(today, intervalDays),
    lastReviewed: today,
  };
}

/**
 * Construye el resumen global y por asignatura de tarjetas pendientes para hoy.
 */
export function buildTodayReviewSummary(folders = [], notes = [], today = toDateInputValue()) {
  const folderSummaries = [];
  const allDueCards = [];
  let totalCards = 0;
  let nextUpcomingReview = null;

  const trackUpcoming = (dateStr, currentEarliest) => {
    if (!dateStr || dateStr <= today) return currentEarliest;
    if (!currentEarliest || dateStr < currentEarliest) return dateStr;
    return currentEarliest;
  };

  for (const folder of folders) {
    const folderNotes = notes.filter((n) => n.folder_id === folder.id);
    const folderDueCards = [];
    const folderAllCards = [];
    let folderTotal = 0;
    let folderUpToDate = 0;
    let folderNextUpcoming = null;

    for (const note of folderNotes) {
      const cards = parseFlashcardsFromContent(note.content || '', note);
      const refDate = note.updated_at ? String(note.updated_at).slice(0, 10) : today;
      const stats = note.flashcard_stats || {};

      for (const card of cards) {
        const enrichedCard = {
          ...card,
          folderId: folder.id,
          folderName: folder.name,
          folderIcon: folder.icon,
        };
        const stat = getCardStat(stats, enrichedCard, refDate, today);
        folderTotal += 1;
        totalCards += 1;
        folderAllCards.push(enrichedCard);

        if (isCardDue(stat, today)) {
          folderDueCards.push({ ...enrichedCard, srs: stat });
        } else {
          folderUpToDate += 1;
          folderNextUpcoming = trackUpcoming(stat?.nextReview, folderNextUpcoming);
          nextUpcomingReview = trackUpcoming(stat?.nextReview, nextUpcomingReview);
        }
      }
    }

    // Prioriza tarjetas vencidas/en Caja 1 sobre tarjetas nuevas sin revisar
    folderDueCards.sort((a, b) => {
      const aHasStat = Boolean(a.srs);
      const bHasStat = Boolean(b.srs);
      if (aHasStat !== bHasStat) return aHasStat ? -1 : 1;
      const aDate = a.srs?.nextReview || '';
      const bDate = b.srs?.nextReview || '';
      if (aDate !== bDate) return aDate < bDate ? -1 : 1;
      return 0;
    });

    allDueCards.push(...folderDueCards);
    folderSummaries.push({
      folder,
      noteCount: folderNotes.length,
      totalCards: folderTotal,
      dueCount: folderDueCards.length,
      upToDateCount: folderUpToDate,
      dueCards: folderDueCards,
      allCards: folderAllCards,
      nextUpcomingReview: folderNextUpcoming,
    });
  }

  allDueCards.sort((a, b) => {
    const aHasStat = Boolean(a.srs);
    const bHasStat = Boolean(b.srs);
    if (aHasStat !== bHasStat) return aHasStat ? -1 : 1;
    const aDate = a.srs?.nextReview || '';
    const bDate = b.srs?.nextReview || '';
    if (aDate !== bDate) return aDate < bDate ? -1 : 1;
    return 0;
  });

  const dueCount = allDueCards.length;
  const estimatedMinutes = dueCount > 0 ? Math.max(1, Math.round((dueCount * 12) / 60)) : 0;

  return {
    totalCards,
    dueCards: allDueCards,
    dueCount,
    upToDateCount: Math.max(0, totalCards - dueCount),
    estimatedMinutes,
    nextUpcomingReview,
    folderSummaries,
  };
}

/**
 * Carga los días de actividad de estudio guardados en localStorage para el usuario.
 */
export function loadStudyDays(userId) {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${ACTIVITY_STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const days = Array.isArray(parsed?.days) ? parsed.days : [];
    return days.filter((d) => DATE_YMD_RE.test(String(d))).sort();
  } catch {
    return [];
  }
}

/**
 * Registra un día activo de estudio (tarjeta repasada o simulacro completado).
 */
export function recordStudyDay(userId, dateStr = toDateInputValue()) {
  if (!userId || typeof window === 'undefined') return [];
  const existing = loadStudyDays(userId);
  if (existing.includes(dateStr)) return existing;

  const cutoff = addDaysToDateStr(dateStr, -120);
  const next = [...existing, dateStr].filter((d) => d >= cutoff).sort();

  try {
    window.localStorage.setItem(
      `${ACTIVITY_STORAGE_PREFIX}${userId}`,
      JSON.stringify({ days: next })
    );
  } catch {
    // Ignorar errores de almacenamiento
  }
  return next;
}

/**
 * Calcula los 7 días (lunes a domingo) de la semana actual sin rachas punitivas.
 */
export function getWeeklyConsistency(studyDays = [], lang = 'es', refDate = new Date()) {
  const labels =
    lang === 'en'
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  const todayStr = toDateInputValue(refDate);
  const dayOfWeek = refDate.getDay(); // 0 = dom, 1 = lun, ..., 6 = sab
  const offsetFromMonday = (dayOfWeek + 6) % 7;
  const monday = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate() - offsetFromMonday
  );

  const daySet = new Set(studyDays);
  const days = labels.map((label, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const dateStr = toDateInputValue(d);
    return {
      dateStr,
      label,
      studied: daySet.has(dateStr),
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
    };
  });

  const activeCount = days.filter((d) => d.studied).length;

  return {
    activeCount,
    totalDays: 7,
    days,
  };
}

/**
 * Comparación tolerante para el modo "Respuesta escrita":
 * ignora mayúsculas/minúsculas, tildes/diacríticos (NFD), espacios sobrantes
 * y signos de puntuación al final.
 */
export function isTolerantAnswerMatch(typedAnswer, expectedAnswer) {
  const normTyped = normalizeForHash(typedAnswer);
  const normExpected = normalizeForHash(expectedAnswer);
  if (!normTyped || !normExpected) return false;
  return normTyped === normExpected;
}

import { toDateInputValue } from './dates.js';
import { flattenFolderTree, getSubtreeFolderIds } from './folderTree.js';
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

function sortDueCards(cards) {
  return [...cards].sort((a, b) => {
    const aHasStat = Boolean(a.srs);
    const bHasStat = Boolean(b.srs);
    if (aHasStat !== bHasStat) return aHasStat ? -1 : 1;
    const aDate = a.srs?.nextReview || '';
    const bDate = b.srs?.nextReview || '';
    if (aDate !== bDate) return aDate < bDate ? -1 : 1;
    return 0;
  });
}

/**
 * Construye el resumen global y jerárquico (Curso -> Asignatura -> Unidades) de tarjetas
 * pendientes para hoy sin duplicar apuntes ni tarjetas.
 */
export function buildTodayReviewSummary(folders = [], notes = [], today = toDateInputValue()) {
  const activeFolders = folders.filter((f) => f && !f.deleted_at);
  const activeNotes = notes.filter((n) => n && !n.deleted_at);
  const folderById = new Map(activeFolders.map((f) => [f.id, f]));
  const directBuckets = new Map();
  const allDueCards = [];
  let totalCards = 0;
  let nextUpcomingReview = null;

  const trackUpcoming = (dateStr, currentEarliest) => {
    if (!dateStr || dateStr <= today) return currentEarliest;
    if (!currentEarliest || dateStr < currentEarliest) return dateStr;
    return currentEarliest;
  };

  for (const folder of activeFolders) {
    directBuckets.set(folder.id, {
      noteCount: 0,
      totalCards: 0,
      upToDateCount: 0,
      dueCards: [],
      allCards: [],
      nextUpcomingReview: null,
    });
  }

  const seenNoteIds = new Set();
  for (const note of activeNotes) {
    if (!note?.id || seenNoteIds.has(note.id)) continue;
    seenNoteIds.add(note.id);

    const folder = folderById.get(note.folder_id);
    const bucket = directBuckets.get(note.folder_id);
    if (bucket) bucket.noteCount += 1;

    const cards = parseFlashcardsFromContent(note.content || '', note);
    const refDate = note.updated_at ? String(note.updated_at).slice(0, 10) : today;
    const stats = note.flashcard_stats || {};

    for (const card of cards) {
      const enrichedCard = {
        ...card,
        folderId: note.folder_id,
        folderName: folder?.name || '',
        folderIcon: folder?.icon || '',
      };
      const stat = getCardStat(stats, enrichedCard, refDate, today);
      totalCards += 1;
      if (bucket) {
        bucket.totalCards += 1;
        bucket.allCards.push(enrichedCard);
      }

      if (isCardDue(stat, today)) {
        const dueCard = { ...enrichedCard, srs: stat };
        allDueCards.push(dueCard);
        if (bucket) bucket.dueCards.push(dueCard);
      } else {
        if (bucket) {
          bucket.upToDateCount += 1;
          bucket.nextUpcomingReview = trackUpcoming(
            stat?.nextReview,
            bucket.nextUpcomingReview
          );
        }
        nextUpcomingReview = trackUpcoming(stat?.nextReview, nextUpcomingReview);
      }
    }
  }

  const flatNodes = flattenFolderTree(activeFolders);
  const summaryById = new Map();

  for (const node of flatNodes) {
    const subtreeIds = getSubtreeFolderIds(node.id, activeFolders);
    let noteCount = 0;
    let folderTotal = 0;
    let folderUpToDate = 0;
    let folderNextUpcoming = null;
    const folderDueCards = [];
    const folderAllCards = [];

    for (const subId of subtreeIds) {
      const b = directBuckets.get(subId);
      if (!b) continue;
      noteCount += b.noteCount;
      folderTotal += b.totalCards;
      folderUpToDate += b.upToDateCount;
      folderNextUpcoming = trackUpcoming(b.nextUpcomingReview, folderNextUpcoming);
      folderDueCards.push(...b.dueCards);
      folderAllCards.push(...b.allCards);
    }

    summaryById.set(node.id, {
      folder: node,
      depth: node.depth,
      childrenCount: node.children.length,
      noteCount,
      totalCards: folderTotal,
      dueCount: folderDueCards.length,
      upToDateCount: folderUpToDate,
      dueCards: sortDueCards(folderDueCards),
      allCards: folderAllCards,
      nextUpcomingReview: folderNextUpcoming,
    });
  }

  // Lista plana de asignaturas (nivel 0 sin hijos, o nivel 1 dentro de cursos)
  const folderSummaries = [];
  const courseGroups = [];
  const standaloneSubjects = [];

  for (const node of flatNodes) {
    const item = summaryById.get(node.id);
    if (!item) continue;

    if (node.depth === 0 && node.children.length > 0) {
      const subjects = node.children
        .map((child) => summaryById.get(child.id))
        .filter(Boolean);
      courseGroups.push({
        ...item,
        subjects,
      });
    } else if (node.depth === 0 && node.children.length === 0) {
      standaloneSubjects.push(item);
      folderSummaries.push(item);
    } else if (node.depth === 1) {
      folderSummaries.push(item);
    }
  }

  const sortedAllDue = sortDueCards(allDueCards);
  const dueCount = sortedAllDue.length;
  const estimatedMinutes = dueCount > 0 ? Math.max(1, Math.round((dueCount * 12) / 60)) : 0;

  return {
    totalCards,
    dueCards: sortedAllDue,
    dueCount,
    upToDateCount: Math.max(0, totalCards - dueCount),
    estimatedMinutes,
    nextUpcomingReview,
    folderSummaries,
    courseGroups,
    standaloneSubjects,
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

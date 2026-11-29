import { hashText, rawHashText } from './hash.js';

const KNOWN_HEADER_COL1 = new Set([
  'concepto/sintaxis',
  'concepto',
  'termino',
  'pregunta',
  'concept/syntax',
  'concept',
  'term',
  'front',
  'anverso',
  'comando',
  'command',
  'id',
]);

function normalizeHeaderCell(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function isFlashcardHeaderRow(row) {
  if (!Array.isArray(row) || row.length === 0) return false;
  const first = normalizeHeaderCell(row[0]);
  if (KNOWN_HEADER_COL1.has(first)) return true;
  return (
    first.startsWith('concepto') ||
    first.startsWith('termino') ||
    first.startsWith('pregunta') ||
    first.startsWith('concept') ||
    first.startsWith('term') ||
    first.startsWith('front')
  );
}

/**
 * Parsea texto CSV (RFC 4180) soportando campos entrecomillados, comas internas,
 * comillas dobles escapadas ("" -> ") y saltos de línea dentro de comillas.
 */
export function parseCsvMatrix(csvText) {
  if (!csvText || typeof csvText !== 'string') return [];

  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim() !== '')) {
    rows.push(currentRow);
  }

  return rows;
}

const FENCE_LINE_RE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;
const MARKDOWN_HEADING_RE = /^#{1,6}\s+/;
const FLASHCARD_HEADING_RE =
  /^#{1,6}\s+.*(?:exportaci[oó]n\s+para\s+flashcards|tarjetas\s+de\s+estudio|flashcards|study\s+cards)/i;

/**
 * Comprueba si un documento Markdown contiene una sección explícita de flashcards.
 */
export function hasFlashcardHeading(markdownContent) {
  if (!markdownContent || typeof markdownContent !== 'string') return false;
  const lines = markdownContent.replace(/\r\n/g, '\n').split('\n');
  let fence = null;
  for (const line of lines) {
    const fm = FENCE_LINE_RE.exec(line);
    if (fence) {
      if (fm && fm[1][0] === fence.char && fm[1].length >= fence.len && !fm[2].trim()) {
        fence = null;
      }
      continue;
    }
    if (fm) {
      fence = { char: fm[1][0], len: fm[1].length };
      continue;
    }
    if (FLASHCARD_HEADING_RE.test(line)) return true;
  }
  return false;
}

/**
 * Extrae todos los bloques de código ```csv ... ``` de un documento Markdown
 * ignorando cualquier falsa coincidencia dentro de otros bloques de código.
 */
export function extractCsvBlocks(markdownContent) {
  if (!markdownContent || typeof markdownContent !== 'string') return [];

  const text = markdownContent.replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const blocks = [];

  let offset = 0;
  let outerFence = null;
  let csvStart = -1;
  let csvFence = '';
  let csvBodyLines = [];
  let inFlashcardSection = false;
  let sawFlashcardSection = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineStart = offset;
    offset += line.length + 1;

    // Dentro de un bloque csv abierto
    if (csvStart !== -1) {
      const closeMatch = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (
        closeMatch &&
        closeMatch[1][0] === csvFence[0] &&
        closeMatch[1].length >= csvFence.length
      ) {
        const blockEnd = lineStart + line.length;
        blocks.push({
          fullMatch: text.slice(csvStart, blockEnd),
          fence: csvFence,
          body: `${csvBodyLines.join('\n')}${csvBodyLines.length ? '\n' : ''}`,
          startIndex: csvStart,
          endIndex: blockEnd,
          inFlashcardSection,
        });
        csvStart = -1;
        csvFence = '';
        csvBodyLines = [];
      } else {
        csvBodyLines.push(line);
      }
      continue;
    }

    // Dentro de otro bloque de código no-csv
    if (outerFence) {
      const closeMatch = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (
        closeMatch &&
        closeMatch[1][0] === outerFence.char &&
        closeMatch[1].length >= outerFence.len
      ) {
        outerFence = null;
      }
      continue;
    }

    const fenceMatch = FENCE_LINE_RE.exec(line);
    if (fenceMatch) {
      const fenceChars = fenceMatch[1];
      const info = fenceMatch[2].trim().toLowerCase();
      if (info === 'csv') {
        csvStart = lineStart;
        csvFence = fenceChars;
        csvBodyLines = [];
      } else {
        outerFence = { char: fenceChars[0], len: fenceChars.length };
      }
      continue;
    }

    if (MARKDOWN_HEADING_RE.test(line)) {
      if (FLASHCARD_HEADING_RE.test(line)) {
        inFlashcardSection = true;
        sawFlashcardSection = true;
      } else {
        inFlashcardSection = false;
      }
    }
  }

  // Si existe al menos una sección explícita de Flashcards, extraer únicamente los bloques ```csv
  // contenidos dentro de dicha(s) sección(es) hasta el siguiente encabezado Markdown.
  if (sawFlashcardSection) {
    return blocks.filter((b) => b.inFlashcardSection);
  }

  return blocks;
}

/**
 * Convierte un texto CSV en tarjetas { id, front, back }, ignorando la cabecera si está presente.
 */
export function parseFlashcardsFromCsv(
  csvText,
  seenIds = new Set(),
  legacySeenIds = new Set()
) {
  const rows = parseCsvMatrix(csvText);
  if (rows.length === 0) return [];

  const dataRows = isFlashcardHeaderRow(rows[0]) ? rows.slice(1) : rows;
  const cards = [];

  for (const cols of dataRows) {
    if (cols.length < 2) continue;

    const front = (cols[0] ?? '').trim();
    const back = (cols.length === 2 ? cols[1] : cols.slice(1).join(', ')).trim();

    if (!front && !back) continue;

    const baseId = `fc_${hashText(`${front}\u0000${back}`)}`;
    let uniqueId = baseId;
    let suffix = 1;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${baseId}_${suffix}`;
      suffix += 1;
    }
    seenIds.add(uniqueId);

    const legacyBaseId = `fc_${rawHashText(`${front}\u0000${back}`)}`;
    let legacyUniqueId = legacyBaseId;
    let legacySuffix = 1;
    while (legacySeenIds.has(legacyUniqueId)) {
      legacyUniqueId = `${legacyBaseId}_${legacySuffix}`;
      legacySuffix += 1;
    }
    legacySeenIds.add(legacyUniqueId);

    cards.push({
      id: uniqueId,
      ...(legacyUniqueId !== uniqueId ? { legacyId: legacyUniqueId } : {}),
      front,
      back,
    });
  }

  return cards;
}

/**
 * Extrae todas las tarjetas de todos los bloques ```csv dentro del contenido Markdown de una nota.
 */
export function parseFlashcardsFromContent(content, noteMeta = null) {
  const blocks = extractCsvBlocks(content);
  if (blocks.length === 0) return [];

  const seenIds = new Set();
  const legacySeenIds = new Set();
  const allCards = [];

  for (const block of blocks) {
    const cards = parseFlashcardsFromCsv(block.body, seenIds, legacySeenIds);
    for (const card of cards) {
      allCards.push(
        noteMeta
          ? {
              ...card,
              noteId: noteMeta.id,
              noteTitle: noteMeta.title || '',
            }
          : card
      );
    }
  }

  return allCards;
}

/**
 * Elimina los bloques ```csv (y su encabezado de sección de flashcards inmediato si existe)
 * para mostrarlos como tarjeta visual interactiva en modo lectura.
 * Si el apunte tiene sección explícita de Flashcards, conserva otros bloques csv (ej. ejemplos de código).
 */
export function stripFlashcardBlocks(content) {
  if (!content) return content;
  const targets = extractCsvBlocks(content);
  if (targets.length === 0) return content;

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const text = lines.join('\n');
  const removeRanges = [];

  for (const blk of targets) {
    let start = blk.startIndex;
    // Retrocede para incluir un encabezado inmediato de Flashcards si precede al bloque
    const prefixLines = text.slice(0, start).split('\n');
    let j = prefixLines.length - 1;
    while (j >= 0 && prefixLines[j].trim() === '') j -= 1;
    if (j >= 0 && FLASHCARD_HEADING_RE.test(prefixLines[j])) {
      start = prefixLines.slice(0, j).join('\n').length;
      if (start > 0) start += 1;
    }
    removeRanges.push({ start, end: blk.endIndex });
  }

  let out = text;
  for (let i = removeRanges.length - 1; i >= 0; i -= 1) {
    const { start, end } = removeRanges[i];
    out = `${out.slice(0, start)}${out.slice(end)}`;
  }

  return out.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Escapa un campo individual para CSV.
 */
export function escapeCsvField(value) {
  const str = String(value ?? '').trim();
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Añade una nueva fila CSV al final del bloque ```csv correspondiente dentro del Markdown.
 */
export function appendCardToCsvContent(
  markdownContent,
  front,
  back,
  targetCsvRef = null,
  headerLine = 'Concepto,Explicación'
) {
  const safeContent = markdownContent ?? '';
  const newLine = `${escapeCsvField(front)},${escapeCsvField(back)}`;
  const blocks = extractCsvBlocks(safeContent);

  if (blocks.length === 0) {
    const separator = safeContent.trim().length > 0 ? '\n\n' : '';
    return `${safeContent}${separator}\`\`\`csv\n${headerLine}\n${newLine}\n\`\`\`\n`;
  }

  let targetBlock = blocks[blocks.length - 1];
  if (typeof targetCsvRef === 'number' && blocks[targetCsvRef]) {
    targetBlock = blocks[targetCsvRef];
  } else if (typeof targetCsvRef === 'string') {
    const normalizedTarget = targetCsvRef.replace(/\r\n/g, '\n').trim();
    const matched = blocks.find(
      (b) => b.body.replace(/\r\n/g, '\n').trim() === normalizedTarget
    );
    if (matched) targetBlock = matched;
  }

  const normalizedBody = targetBlock.body.replace(/\r\n/g, '\n');
  const needsLeadingNewline =
    normalizedBody.length > 0 && !normalizedBody.endsWith('\n');
  const updatedBody = `${normalizedBody}${needsLeadingNewline ? '\n' : ''}${newLine}\n`;
  const replacementBlock = `${targetBlock.fence}csv\n${updatedBody}${targetBlock.fence}`;

  return (
    safeContent.slice(0, targetBlock.startIndex) +
    replacementBlock +
    safeContent.slice(targetBlock.endIndex)
  );
}

/**
 * Reescribe de forma segura el bloque ```csv de un apunte a partir de una lista editable
 * de tarjetas { front, back }, escapando comillas y comas automáticamente.
 */
export function replaceCsvCardsInContent(
  markdownContent,
  cards = [],
  headerLine = 'Concepto,Explicación'
) {
  const safeContent = markdownContent ?? '';
  const validCards = cards
    .map((c) => ({
      front: String(c?.front ?? '').trim(),
      back: String(c?.back ?? '').trim(),
    }))
    .filter((c) => c.front && c.back);

  const blocks = extractCsvBlocks(safeContent);

  if (validCards.length === 0) {
    if (blocks.length === 0) return safeContent;
    const stripped = stripFlashcardBlocks(safeContent);
    return stripped ? `${stripped}\n` : '';
  }

  const csvRows = validCards.map(
    (c) => `${escapeCsvField(c.front)},${escapeCsvField(c.back)}`
  );

  if (blocks.length === 0) {
    const separator = safeContent.trim().length > 0 ? '\n\n' : '';
    return `${safeContent.trimEnd()}${separator}\`\`\`csv\n${headerLine}\n${csvRows.join('\n')}\n\`\`\`\n`;
  }

  // Consolida primero bloques secundarios si existiera más de uno
  let updated = safeContent;
  for (let i = blocks.length - 1; i >= 1; i -= 1) {
    const b = blocks[i];
    updated = `${updated.slice(0, b.startIndex).trimEnd()}\n\n${updated.slice(b.endIndex).trimStart()}`;
  }

  const first = blocks[0];
  const existingRows = parseCsvMatrix(first.body);
  const resolvedHeader =
    existingRows.length > 0 && isFlashcardHeaderRow(existingRows[0])
      ? existingRows[0].map(escapeCsvField).join(',')
      : headerLine;

  const replacementBlock = `${first.fence}csv\n${resolvedHeader}\n${csvRows.join('\n')}\n${first.fence}`;

  return (
    updated.slice(0, first.startIndex) +
    replacementBlock +
    updated.slice(first.endIndex)
  ).replace(/\n{3,}/g, '\n\n');
}

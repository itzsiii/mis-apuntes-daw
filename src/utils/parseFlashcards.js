import { hashText } from './hash.js';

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

/**
 * Extrae todos los bloques de código ```csv ... ``` de un documento Markdown.
 */
export function extractCsvBlocks(markdownContent) {
  if (!markdownContent || typeof markdownContent !== 'string') return [];

  const blocks = [];
  const regex = /^[ \t]*(`{3,})csv[ \t]*\r?\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm;
  let match;

  while ((match = regex.exec(markdownContent)) !== null) {
    blocks.push({
      fullMatch: match[0],
      fence: match[1],
      body: match[2],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }

  return blocks;
}

/**
 * Convierte un texto CSV en tarjetas { id, front, back }, ignorando la cabecera si está presente.
 */
export function parseFlashcardsFromCsv(csvText, seenIds = new Set()) {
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

    cards.push({
      id: uniqueId,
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
  const allCards = [];

  for (const block of blocks) {
    const cards = parseFlashcardsFromCsv(block.body, seenIds);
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

const FLASHCARD_HEADING_RE =
  /^#{1,6}\s+.*(?:flashcards|tarjetas\s+de\s+estudio|exportaci[oó]n\s+para\s+flashcards)/i;

/**
 * Elimina los bloques ```csv (y su encabezado de sección de flashcards inmediato si existe)
 * para mostrarlos como tarjeta visual interactiva en modo lectura.
 */
export function stripFlashcardBlocks(content) {
  if (!content) return content;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inCsvFence = false;
  let fenceLen = 3;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (inCsvFence) {
      const closeMatch = /^\s{0,3}(`{3,})\s*$/.exec(line);
      if (closeMatch && closeMatch[1].length >= fenceLen) {
        inCsvFence = false;
      }
      continue;
    }

    const openMatch = /^\s{0,3}(`{3,})csv[ \t]*$/i.exec(line);
    if (openMatch) {
      inCsvFence = true;
      fenceLen = openMatch[1].length;

      // Si justo antes del bloque csv solo había líneas vacías y un encabezado de flashcards, quitarlo
      let j = out.length - 1;
      while (j >= 0 && out[j].trim() === '') j -= 1;
      if (j >= 0 && FLASHCARD_HEADING_RE.test(out[j])) {
        out.length = j;
      }
      continue;
    }

    out.push(line);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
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

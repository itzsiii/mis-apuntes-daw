/**
 * Calcula un identificador determinista corto a partir del texto de la tarjeta
 * para que su progreso en `flashcard_stats` sea estable aunque cambien otras filas.
 */
function hashCardText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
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

  // Última fila si no termina en salto de línea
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
 * Convierte un texto CSV en tarjetas { id, front, back }, ignorando la primera fila (cabecera).
 */
export function parseFlashcardsFromCsv(csvText, seenIds = new Set()) {
  const rows = parseCsvMatrix(csvText);
  if (rows.length <= 1) return [];

  // Ignorar siempre la primera fila de cabecera (ej. "Concepto/Sintaxis,Qué hace")
  const dataRows = rows.slice(1);
  const cards = [];

  for (const cols of dataRows) {
    if (cols.length < 2) continue;

    const front = (cols[0] ?? '').trim();
    const back = (cols.length === 2 ? cols[1] : cols.slice(1).join(', ')).trim();

    if (!front && !back) continue;

    const baseId = `fc_${hashCardText(`${front}\u0000${back}`)}`;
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
              noteTitle: noteMeta.title || 'Sin título',
            }
          : card
      );
    }
  }

  return allCards;
}

/**
 * Escapa un campo individual para CSV (envuelve en comillas dobles si contiene comas, comillas o saltos).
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
 * Si `targetCsvBody` se proporciona (ej. abierto desde CodeBlock), apunta a ese bloque; si no, al último bloque csv.
 * Si no existiera ningún bloque ```csv en el apunte, crea uno nuevo al final del documento.
 */
export function appendCardToCsvContent(
  markdownContent,
  front,
  back,
  targetCsvRef = null
) {
  const safeContent = markdownContent ?? '';
  const newLine = `${escapeCsvField(front)},${escapeCsvField(back)}`;
  const blocks = extractCsvBlocks(safeContent);

  if (blocks.length === 0) {
    const separator = safeContent.trim().length > 0 ? '\n\n' : '';
    return `${safeContent}${separator}\`\`\`csv\nConcepto/Sintaxis,Qué hace\n${newLine}\n\`\`\`\n`;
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

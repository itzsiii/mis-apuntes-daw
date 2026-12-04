import {
  escapeCsvField,
  hasFlashcardHeading,
  parseFlashcardsFromContent,
} from './parseFlashcards.js';
import { hasExamSection } from './parseExam.js';

const LIST_PREFIX_RE = /^\s*(?:[-*+•]|\d+[.)])\s+/;
const HEADING_RE = /^#{1,6}\s+/;
const URL_OR_TIME_RE = /(?:https?:\/\/|ftp:\/\/|^\d{1,2}:\d{2}\b)/i;
const DATE_SLASH_RE = /^\d{1,4}\/\d{1,2}\/\d{1,4}$/;

function stripBoldWrapper(str) {
  const s = str.trim();
  if ((s.startsWith('**') && s.endsWith('**')) || (s.startsWith('__') && s.endsWith('__'))) {
    return s.slice(2, -2).trim();
  }
  return s;
}

/**
 * Intenta separar una línea en { front, back } si sigue cualquiera de los formatos:
 * - 3 partes con barra: Palabra / pronunciación / traducción -> "Palabra (pronunciación)" + "traducción"
 * - 2 partes con barra: Concepto / definición
 * - Flechas: Concepto -> definición | Concepto => definición | Concepto → definición
 * - Separadores clásicos: :, —, –, -, =
 */
export function parseDefinitionLine(rawLine) {
  if (!rawLine || typeof rawLine !== 'string') return null;
  let line = rawLine.trim();
  if (!line || HEADING_RE.test(line) || line.startsWith('```')) return null;

  line = line.replace(LIST_PREFIX_RE, '').trim();
  if (!line || URL_OR_TIME_RE.test(line)) return null;

  // 1) Formato con barras "/" (vocabulario de 3 partes o definición de 2 partes)
  if (line.includes('/') && !line.includes('://') && !DATE_SLASH_RE.test(line)) {
    const parts = line
      .split('/')
      .map((p) => stripBoldWrapper(p).trim())
      .filter(Boolean);

    if (parts.length === 3 && parts[0].length <= 80 && parts[2].length >= 1) {
      return {
        front: `${parts[0]} (${parts[1]})`,
        back: parts[2],
      };
    }
    if (parts.length === 2 && parts[0].length <= 85 && parts[1].length >= 2) {
      return {
        front: parts[0],
        back: parts[1],
      };
    }
  }

  // 2) Flechas y separadores clásicos
  const separators = [
    /\s*(?:=>|->|→)\s*/, // flechas
    /\s+[—–]\s+/, // raya larga o en-dash con espacios
    /:\s+/, // dos puntos + espacio
    /\s+-\s+/, // guion con espacios
    /\s*=\s*/, // signo igual
  ];

  for (const sepRe of separators) {
    if (sepRe.source.includes('=') && !sepRe.source.includes('=>') && /(?:==|!=|<=|>=|=>)/.test(line)) {
      continue;
    }

    const match = sepRe.exec(line);
    if (!match || match.index === 0) continue;

    const rawFront = line.slice(0, match.index);
    const rawBack = line.slice(match.index + match[0].length);

    const front = stripBoldWrapper(rawFront).replace(/[:\-—–=]+$/, '').trim();
    const back = rawBack.trim();

    if (
      front.length >= 1 &&
      front.length <= 85 &&
      back.length >= 2 &&
      !URL_OR_TIME_RE.test(front)
    ) {
      return { front, back };
    }
  }

  return null;
}

/**
 * Limpia saltos de línea rotos típicos de OCR / Google Lens / Live Text
 * y palabras cortadas con guion al final de línea.
 */
export function cleanOcrText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  const preCleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/([\p{L}])-\n([\p{L}])/gu, '$1$2');

  const rawLines = preCleaned.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());
  const merged = [];

  for (const line of rawLines) {
    if (line === '') {
      if (merged.length > 0 && merged[merged.length - 1] !== '') {
        merged.push('');
      }
      continue;
    }

    const prev = merged[merged.length - 1];
    const isStructuralLine =
      HEADING_RE.test(line) ||
      LIST_PREFIX_RE.test(line) ||
      Boolean(parseDefinitionLine(line));

    const prevEndsSentence = prev ? /[.!?:;…]$/.test(prev) : true;
    const startsLowerOrCont = /^[a-záéíóúüñ,;)\]]/.test(line);

    if (
      prev &&
      prev !== '' &&
      !HEADING_RE.test(prev) &&
      !isStructuralLine &&
      !prevEndsSentence &&
      startsLowerOrCont
    ) {
      merged[merged.length - 1] = `${prev} ${line}`;
    } else {
      merged.push(line);
    }
  }

  return merged.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Extrae definiciones únicas de un texto ya limpio.
 */
export function extractDefinitions(text) {
  if (!text) return [];
  const lines = text.split('\n');
  const seen = new Set();
  const defs = [];
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const parsed = parseDefinitionLine(line);
    if (!parsed) continue;

    const key = parsed.front.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    defs.push(parsed);
  }

  return defs;
}

function buildSummary(bodyText, definitions) {
  const plainParagraphs = bodyText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !HEADING_RE.test(l) && !l.startsWith('```'));

  const sentences = plainParagraphs
    .join(' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length > 0) {
    return sentences.slice(0, 3).join(' ').slice(0, 320);
  }
  if (definitions.length > 0) {
    return definitions
      .slice(0, 3)
      .map((d) => `${d.front}: ${d.back}`)
      .join(' · ')
      .slice(0, 320);
  }
  return bodyText.slice(0, 240);
}

/**
 * Construye el Markdown completo a partir de título, cuerpo limpio y lista editable de tarjetas.
 */
export function buildStructuredMarkdown({ title, bodyText, cards = [], lang = 'es' }) {
  const isEn = lang === 'en';
  const resolvedTitle = (title || '').trim() || (isEn ? 'Scanned notes' : 'Apuntes escaneados');
  const validCards = cards
    .map((c) => ({ front: (c.front || '').trim(), back: (c.back || '').trim() }))
    .filter((c) => c.front && c.back);

  const summary = buildSummary(bodyText || '', validCards);
  const formattedBody = (bodyText || '')
    .split('\n')
    .map((line) => {
      const def = parseDefinitionLine(line);
      if (def) {
        return `- **${def.front}**: ${def.back}`;
      }
      return line;
    })
    .join('\n');

  const summaryHeading = isEn ? '### 🎯 Summary' : '### 🎯 Resumen';
  const notesHeading = isEn ? '### 📚 Notes' : '### 📚 Apuntes';
  const cardsHeading = isEn ? '### 🗂️ Study cards' : '### 🗂️ Tarjetas de estudio';
  const csvHeader = isEn ? 'Concept,Explanation' : 'Concepto,Explicación';

  const sections = [
    `# ${resolvedTitle}`,
    '',
    summaryHeading,
    summary,
    '',
    notesHeading,
    formattedBody,
  ];

  if (validCards.length > 0) {
    const csvRows = validCards.map(
      (d) => `${escapeCsvField(d.front)},${escapeCsvField(d.back)}`
    );
    sections.push('', cardsHeading, '```csv', csvHeader, ...csvRows, '```');
  }

  return `${sections.join('\n').trim()}\n`;
}

const STRUCTURED_CSV_FENCE_RE = /^\s{0,3}(?:`{3,}|~{3,})csv[ \t]*$/im;

/**
 * Comprueba si un texto ya tiene estructura explícita (bloque ```csv, encabezado de Flashcards
 * o encabezado de Simulador de Examen). En ese caso NO debe reescribirse ni extraer definiciones
 * de líneas normales.
 */
export function isStructuredNote(rawText) {
  if (!rawText || typeof rawText !== 'string') return false;
  return (
    STRUCTURED_CSV_FENCE_RE.test(rawText) ||
    hasFlashcardHeading(rawText) ||
    hasExamSection(rawText)
  );
}

function extractLeadingHeadingTitle(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = /^#{1,6}\s+(.+)$/.exec(trimmed);
    if (m) return m[1].trim();
    break;
  }
  return '';
}

/**
 * Convierte texto plano / OCR / Google Lens en un apunte estructurado con Resumen,
 * Apuntes y bloque ```csv de Flashcards listo para activar los juegos.
 * Si el texto ya es un apunte estructurado, lo pasa intacto ("tal cual") sin tocarlo.
 */
export function autoStructureNotes(rawText, { title = '', lang = 'es' } = {}) {
  const isEn = lang === 'en';
  const normalizedRaw = String(rawText ?? '').replace(/\r\n/g, '\n');

  if (!normalizedRaw.trim()) {
    return {
      isStructured: false,
      title: title.trim() || (isEn ? 'Scanned notes' : 'Apuntes escaneados'),
      bodyText: '',
      markdown: '',
      definitions: [],
    };
  }

  // Modo "pasar tal cual": conservar intactos los apuntes ya estructurados
  if (isStructuredNote(normalizedRaw)) {
    const parsedCards = parseFlashcardsFromContent(normalizedRaw);
    const resolvedTitle =
      title.trim() ||
      extractLeadingHeadingTitle(normalizedRaw) ||
      (isEn ? 'Notes' : 'Apuntes');

    return {
      isStructured: true,
      title: resolvedTitle,
      bodyText: normalizedRaw,
      markdown: normalizedRaw,
      definitions: parsedCards,
    };
  }

  const cleaned = cleanOcrText(normalizedRaw);
  const lines = cleaned.split('\n');
  let resolvedTitle = title.trim();
  let bodyLines = lines;

  if (!resolvedTitle && lines.length > 1) {
    const first = lines[0].replace(/^#+\s*/, '').trim();
    if (
      first.length >= 3 &&
      first.length <= 70 &&
      !parseDefinitionLine(lines[0]) &&
      !/[.!?]$/.test(first)
    ) {
      resolvedTitle = first;
      bodyLines = lines.slice(1);
    }
  }

  if (!resolvedTitle) {
    resolvedTitle = isEn ? 'Scanned notes' : 'Apuntes escaneados';
  }

  const bodyText = bodyLines.join('\n').trim() || cleaned;
  const definitions = extractDefinitions(bodyText);
  const markdown = buildStructuredMarkdown({
    title: resolvedTitle,
    bodyText,
    cards: definitions,
    lang,
  });

  return {
    isStructured: false,
    title: resolvedTitle,
    bodyText,
    markdown,
    definitions,
  };
}

/**
 * Conserva texto pegado o OCR como nota Markdown limpia sin añadir bloques de estudio
 * ni forzar encabezados o tarjetas CSV (usado por defecto en espacios Generales).
 */
export function buildPlainMarkdownImport(rawText, { title = '', lang = 'es' } = {}) {
  const isEn = lang === 'en';
  const normalizedRaw = String(rawText ?? '').replace(/\r\n/g, '\n').trim();

  if (!normalizedRaw) {
    return {
      isStructured: false,
      title: title.trim() || (isEn ? 'Imported note' : 'Nota importada'),
      bodyText: '',
      markdown: '',
      definitions: [],
    };
  }

  const lines = normalizedRaw.split('\n');
  let resolvedTitle = title.trim();
  let bodyText = normalizedRaw;

  if (!resolvedTitle) {
    const headingTitle = extractLeadingHeadingTitle(normalizedRaw);
    if (headingTitle) {
      resolvedTitle = headingTitle;
    } else if (lines.length > 1) {
      const first = lines[0].trim();
      if (first.length >= 2 && first.length <= 70 && !/[.!?]$/.test(first)) {
        resolvedTitle = first;
        bodyText = lines.slice(1).join('\n').trim() || normalizedRaw;
      }
    }
  }

  if (!resolvedTitle) {
    resolvedTitle = isEn ? 'Imported note' : 'Nota importada';
  }

  return {
    isStructured: false,
    title: resolvedTitle,
    bodyText,
    markdown: bodyText,
    definitions: [],
  };
}

/**
 * Extrae definiciones de un apunte ya existente y añade solo el bloque ```csv de flashcards
 * sin alterar el resto del texto escrito por el usuario.
 */
export function appendExtractedFlashcards(markdownContent, lang = 'es') {
  const safeContent = markdownContent ?? '';
  const cleaned = cleanOcrText(safeContent);
  const defs = extractDefinitions(cleaned);
  if (defs.length === 0) return { updatedContent: safeContent, addedCount: 0 };

  const existing = parseFlashcardsFromContent(safeContent);
  const existingFronts = new Set(existing.map((c) => c.front.toLowerCase()));
  const newDefs = defs.filter((d) => !existingFronts.has(d.front.toLowerCase()));
  if (newDefs.length === 0) return { updatedContent: safeContent, addedCount: 0 };

  const isEn = lang === 'en';
  const cardsHeading = isEn ? '### 🗂️ Study cards' : '### 🗂️ Tarjetas de estudio';
  const csvHeader = isEn ? 'Concept,Explanation' : 'Concepto,Explicación';
  const csvRows = newDefs.map(
    (d) => `${escapeCsvField(d.front)},${escapeCsvField(d.back)}`
  );

  const separator = safeContent.trim().length > 0 ? '\n\n' : '';
  const block = `${cardsHeading}\n\`\`\`csv\n${csvHeader}\n${csvRows.join('\n')}\n\`\`\`\n`;

  return {
    updatedContent: `${safeContent.trimEnd()}${separator}${block}`,
    addedCount: newDefs.length,
  };
}

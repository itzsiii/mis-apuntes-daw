import { toDateInputValue } from './dates.js';
import { getFolderPath } from './folderTree.js';

const encoder = new TextEncoder();

// Tabla CRC-32 estándar (polinomio IEEE 802.3) precalculada para archivos ZIP válidos
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate =
    ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    (date.getSeconds() >> 1);
  return { dosDate, dosTime };
}

/**
 * Sanea un segmento de carpeta o archivo eliminando caracteres inválidos en sistemas de archivos.
 */
export function sanitizeZipSegment(name, fallback = 'untitled') {
  const cleaned = Array.from(String(name ?? '').trim())
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 80);

  return cleaned || fallback;
}

/**
 * Construye la lista de rutas y contenidos Markdown respetando la jerarquía de carpetas activas
 * y excluyendo por completo los elementos en Papelera (`deleted_at`).
 */
export function buildNotesZipEntries(
  folders = [],
  notes = [],
  fallbackTitle = 'Untitled'
) {
  const activeFolders = (folders || []).filter((f) => f && !f.deleted_at);
  const activeFolderIds = new Set(activeFolders.map((f) => f.id));
  const activeNotes = (notes || []).filter(
    (n) =>
      n &&
      !n.deleted_at &&
      (!n.folder_id || activeFolderIds.has(n.folder_id))
  );

  const usedPaths = new Set();
  const entries = [];

  for (const note of activeNotes) {
    const folderSegments = note.folder_id
      ? getFolderPath(note.folder_id, activeFolders).map((f) =>
          sanitizeZipSegment(f.name, 'folder')
        )
      : [];

    const baseTitle = sanitizeZipSegment(note.title || fallbackTitle, 'note');
    const dirPrefix =
      folderSegments.length > 0 ? `${folderSegments.join('/')}/` : '';

    let candidate = `${dirPrefix}${baseTitle}.md`;
    let suffix = 2;
    while (usedPaths.has(candidate.toLowerCase())) {
      candidate = `${dirPrefix}${baseTitle} (${suffix}).md`;
      suffix += 1;
    }
    usedPaths.add(candidate.toLowerCase());

    entries.push({
      path: candidate,
      content: String(note.content ?? ''),
    });
  }

  return entries;
}

/**
 * Genera un archivo ZIP estándar (método Store sin compresión externa) como `Uint8Array`.
 */
export function createZipBytes(entries = []) {
  const { dosDate, dosTime } = getDosDateTime(new Date());
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(String(entry.path || 'note.md'));
    const dataBytes =
      entry.content instanceof Uint8Array
        ? entry.content
        : encoder.encode(String(entry.content ?? ''));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression method: Store (0)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra field length
    localHeader.set(nameBytes, 30);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Store
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra length
    cv.setUint16(32, 0, true); // comment length
    cv.setUint16(34, 0, true); // disk number
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // relative offset of local header
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);

  return output;
}

/**
 * Empaqueta y descarga en el navegador una copia .zip de todos los apuntes activos.
 */
export function exportLibraryAsZip(
  folders = [],
  notes = [],
  {
    fallbackTitle = 'Untitled',
    filenamePrefix = 'mis-apuntes-backup',
    dateStr = toDateInputValue(),
  } = {}
) {
  const entries = buildNotesZipEntries(folders, notes, fallbackTitle);
  const zipBytes = createZipBytes(entries);
  const blob = new Blob([zipBytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${dateStr}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
  return { count: entries.length };
}

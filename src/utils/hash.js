/**
 * Normaliza un texto para hashing estable de tarjetas:
 * elimina tildes/diacríticos, pasa a minúsculas, recorta extremos,
 * colapsa espacios múltiples y elimina puntuación final.
 */
export function normalizeForHash(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?¡¿…]+$/g, '')
    .trim();
}

/**
 * Hash FNV-1a sin normalizar (solo para migración transparente de IDs antiguos).
 */
export function rawHashText(text) {
  const input = String(text ?? '');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Hash FNV-1a corto y determinista sobre texto normalizado.
 * Soporta pares separados por `\u0000` normalizando cada cara por separado.
 */
export function hashText(text) {
  const raw = String(text ?? '');
  const normalized = raw.includes('\u0000')
    ? raw.split('\u0000').map(normalizeForHash).join('\u0000')
    : normalizeForHash(raw);
  return rawHashText(normalized);
}

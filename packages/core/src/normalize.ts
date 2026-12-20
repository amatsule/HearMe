/** Normalises text for "same meaning" comparison: case, ё/е, accents, punctuation, spaces. */
export function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0000/g, 'ñ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

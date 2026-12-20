export type Language = 'ru' | 'es';

/** A word as a list of phoneme symbols, e.g. "дом" → ["d", "a", "m"]. */
export type PhonemeWord = string[];

// Simplified, stress-agnostic mapping. Iotated vowels drop the /j/ because the child's errors
// are about consonants. Unstressed "о"≈"а" (akanye) is handled as a cheap vowel substitution
// during matching, so "о" stays /o/ here and Cyrillic transcriptions of Spanish words still match.
const RU_MAP: Record<string, string[]> = {
  а: ['a'], б: ['b'], в: ['v'], г: ['g'], д: ['d'], е: ['e'], ё: ['o'], ж: ['ʒ'],
  з: ['z'], и: ['i'], й: ['j'], к: ['k'], л: ['l'], м: ['m'], н: ['n'], о: ['o'],
  п: ['p'], р: ['r'], с: ['s'], т: ['t'], у: ['u'], ф: ['f'], х: ['x'], ц: ['ts'],
  ч: ['tʃ'], ш: ['ʃ'], щ: ['ʃ'], ъ: [], ы: ['i'], ь: [], э: ['e'], ю: ['u'], я: ['a'],
};

const ES_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

function ruWord(word: string): PhonemeWord {
  const out: string[] = [];
  for (const ch of word) out.push(...(RU_MAP[ch] ?? []));
  return out;
}

function esWord(word: string): PhonemeWord {
  // Strip accents but keep ñ.
  const w = word.replace(/ñ/g, '\u0000').normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0000/g, 'ñ');
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i]!;
    const next = w[i + 1] ?? '';
    const front = next === 'e' || next === 'i';
    switch (c) {
      case 'c':
        if (next === 'h') { out.push('tʃ'); i++; }
        else out.push(front ? 's' : 'k');
        break;
      case 'q':
        out.push('k');
        if (next === 'u') i++;
        break;
      case 'g':
        if (next === 'u' && (w[i + 2] === 'e' || w[i + 2] === 'i')) { out.push('g'); i++; }
        else out.push(front ? 'x' : 'g');
        break;
      case 'l':
        if (next === 'l') { out.push('j'); i++; }
        else out.push('l');
        break;
      case 'r':
        out.push('r');
        if (next === 'r') i++;
        break;
      case 'y':
        out.push(ES_VOWELS.has(next) ? 'j' : 'i');
        break;
      case 'h': break;
      case 'j': out.push('x'); break;
      case 'v': out.push('b'); break;
      case 'w': out.push('u'); break;
      case 'x': out.push('k', 's'); break;
      case 'z': out.push('s'); break;
      case 'ñ': out.push('ɲ'); break;
      default:
        if (/[a-z]/.test(c)) out.push(c);
    }
  }
  return out;
}

const CYRILLIC = /\p{Script=Cyrillic}/u;

/** Guesses a word's language from its script: Cyrillic → ru, everything else → es. */
export function detectWordLanguage(word: string): Language {
  return CYRILLIC.test(word) ? 'ru' : 'es';
}

export function splitWords(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
}

/**
 * Converts text to phoneme words. When `lang` is omitted, each word's language is
 * detected from its script, which supports mixed ru+es sentences.
 */
export function toPhonemes(text: string, lang?: Language): PhonemeWord[] {
  return splitWords(text)
    .map((word) => ((lang ?? detectWordLanguage(word)) === 'ru' ? ruWord(word) : esWord(word)))
    .filter((w) => w.length > 0);
}

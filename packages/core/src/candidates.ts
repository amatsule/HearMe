import { detectWordLanguage, splitWords, toPhonemes, type Language, type PhonemeWord } from './phonetics.ts';
import { applyRules, rulesFor, type SubstitutionRule } from './rules.ts';

export interface DictionaryEntry {
  text: string;
  /** Omit for mixed-language phrases: the language is then detected per word. */
  lang?: Language;
}

export interface Candidate {
  entry: DictionaryEntry;
  /** 0..1, 1 = the heard sounds match exactly. */
  score: number;
  /** True when the match only works after applying the child's sound rules. */
  viaRules: boolean;
}

const WORD_BREAK = '|';

function flatten(words: PhonemeWord[]): string[] {
  return words.flatMap((w, i) => (i === 0 ? w : [WORD_BREAK, ...w]));
}

export function levenshtein(a: readonly string[], b: readonly string[]): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    prev = cur;
  }
  return prev[b.length]!;
}

export function similarity(a: readonly string[], b: readonly string[]): number {
  const max = Math.max(a.length, b.length);
  return max === 0 ? 1 : 1 - levenshtein(a, b) / max;
}

/** Phoneme words of a text, with the language taken from the hint or detected per word. */
function wordsWithLanguage(text: string, lang?: Language): { lang: Language; phonemes: PhonemeWord }[] {
  return splitWords(text)
    .map((w) => {
      const wordLang = lang ?? detectWordLanguage(w);
      return { lang: wordLang, phonemes: toPhonemes(w, wordLang)[0] ?? [] };
    })
    .filter((w) => w.phonemes.length > 0);
}

/**
 * Ranks dictionary entries by how well the heard transcript matches either the
 * correct pronunciation or the pronunciation predicted by the child's sound rules.
 */
export function generateCandidates(
  transcript: string,
  dictionary: DictionaryEntry[],
  rules: SubstitutionRule[],
  options: { langHint?: Language; limit?: number } = {},
): Candidate[] {
  const heard = flatten(wordsWithLanguage(transcript, options.langHint).map((w) => w.phonemes));
  if (heard.length === 0) return [];

  return dictionary
    .map((entry) => {
      const words = wordsWithLanguage(entry.text, entry.lang);
      const target = words.map((w) => w.phonemes);
      const predicted = words.map((w) => applyRules(w.phonemes, rulesFor(rules, w.lang)));
      const direct = similarity(heard, flatten(target));
      const withRules = similarity(heard, flatten(predicted));
      return { entry, score: Math.max(direct, withRules), viaRules: withRules > direct };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, options.limit ?? 10);
}

import { detectWordLanguage, splitWords, toPhonemes, type Language, type PhonemeWord } from './phonetics.ts';
import { positionMatches, rulesFor, type SubstitutionRule } from './rules.ts';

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

/** Cost of a sound change explained by one of the child's rules (a full mismatch costs 1). */
const RULE_COST = 0.05;

/** Vowels that are easily confused in transcription (e.g. Russian unstressed о≈а). */
const SIMILAR_VOWEL_COST = 0.3;
const SIMILAR_VOWELS = new Set(['a:o', 'o:a', 'e:i', 'i:e', 'o:u', 'u:o']);

function substitutionCost(target: TargetPhoneme, heard: string): number {
  if (heard === target.ph) return 0;
  if (target.variants.has(heard)) return RULE_COST;
  if (SIMILAR_VOWELS.has(`${target.ph}:${heard}`)) return SIMILAR_VOWEL_COST;
  return 1;
}

/** A target phoneme with the variants the child's rules allow for it at this position. */
interface TargetPhoneme {
  ph: string;
  variants: Set<string>;
  droppable: boolean;
}

function targetPhonemes(words: { lang: Language; phonemes: PhonemeWord }[], rules: SubstitutionRule[]): TargetPhoneme[] {
  const out: TargetPhoneme[] = [];
  words.forEach((word, w) => {
    if (w > 0) out.push({ ph: WORD_BREAK, variants: new Set(), droppable: false });
    const langRules = rulesFor(rules, word.lang);
    word.phonemes.forEach((ph, i) => {
      const matching = langRules.filter((r) => r.from === ph && positionMatches(r.position ?? 'any', i, word.phonemes.length));
      out.push({
        ph,
        variants: new Set(matching.filter((r) => r.to).map((r) => r.to)),
        droppable: matching.some((r) => !r.to),
      });
    });
  });
  return out;
}

/** Edit distance where substitutions and deletions explained by the child's rules are cheap. */
function ruleAwareDistance(target: TargetPhoneme[], heard: readonly string[]): number {
  let prev = Array.from({ length: heard.length + 1 }, (_, j) => j);
  for (let i = 1; i <= target.length; i++) {
    const t = target[i - 1]!;
    const deleteCost = t.droppable ? RULE_COST : 1;
    const cur = [prev[0]! + deleteCost];
    for (let j = 1; j <= heard.length; j++) {
      const subCost = substitutionCost(t, heard[j - 1]!);
      cur[j] = Math.min(prev[j]! + deleteCost, cur[j - 1]! + 1, prev[j - 1]! + subCost);
    }
    prev = cur;
  }
  return prev[heard.length]!;
}

/**
 * Ranks dictionary entries by how well the heard transcript matches the entry's
 * pronunciation, treating sound changes described by the child's rules as near-matches.
 * Several rules for the same sound (e.g. /d/→/t/ and /d/→/k/) are all allowed.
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
      const target = targetPhonemes(words, rules);
      const max = Math.max(target.length, heard.length);
      const direct = similarity(heard, target.map((t) => t.ph));
      const withRules = 1 - ruleAwareDistance(target, heard) / max;
      return { entry, score: Math.max(direct, withRules), viaRules: withRules > direct };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, options.limit ?? 10);
}

import type { Language, PhonemeWord } from './phonetics.ts';

export type RulePosition = 'any' | 'start' | 'middle' | 'end';

/**
 * A sound the child replaces: `from` is the intended phoneme, `to` what he says.
 * An empty `to` means the sound is dropped. Empty `languages` = all languages.
 */
export interface SubstitutionRule {
  from: string;
  to: string;
  position?: RulePosition;
  languages?: Language[];
}

export function positionMatches(position: RulePosition, index: number, length: number): boolean {
  switch (position) {
    case 'start': return index === 0;
    case 'end': return index === length - 1;
    case 'middle': return index > 0 && index < length - 1;
    default: return true;
  }
}

export function rulesFor(rules: SubstitutionRule[], lang: Language): SubstitutionRule[] {
  return rules.filter((r) => !r.languages?.length || r.languages.includes(lang));
}

/** Predicts how the child pronounces a word: applies the first matching rule per phoneme. */
export function applyRules(word: PhonemeWord, rules: SubstitutionRule[]): PhonemeWord {
  const out: string[] = [];
  word.forEach((ph, i) => {
    const rule = rules.find((r) => r.from === ph && positionMatches(r.position ?? 'any', i, word.length));
    if (!rule) out.push(ph);
    else if (rule.to) out.push(rule.to);
  });
  return out;
}

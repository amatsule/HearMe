import { describe, expect, it } from 'vitest';
import { applyRules, generateCandidates, normalizeForCompare, toPhonemes, type SubstitutionRule } from '../src/index.ts';

const dToK: SubstitutionRule[] = [{ from: 'd', to: 'k' }];

describe('toPhonemes', () => {
  it('maps Russian letters, reducing о to a', () => {
    expect(toPhonemes('дом', 'ru')).toEqual([['d', 'a', 'm']]);
  });

  it('handles Spanish digraphs and soft c/g', () => {
    expect(toPhonemes('queso chico gente', 'es')).toEqual([
      ['k', 'e', 's', 'o'],
      ['tʃ', 'i', 'k', 'o'],
      ['x', 'e', 'n', 't', 'e'],
    ]);
  });

  it('detects the language per word in mixed sentences', () => {
    expect(toPhonemes('Я хочу agua')).toEqual([['a'], ['x', 'a', 'tʃ', 'u'], ['a', 'g', 'u', 'a']]);
  });
});

describe('applyRules', () => {
  it('replaces д with к', () => {
    expect(applyRules(['d', 'a', 'm'], dToK)).toEqual(['k', 'a', 'm']);
  });

  it('respects the rule position', () => {
    const startOnly: SubstitutionRule[] = [{ from: 'd', to: 'k', position: 'start' }];
    expect(applyRules(['v', 'a', 'd', 'a'], startOnly)).toEqual(['v', 'a', 'd', 'a']);
  });

  it('drops a sound when "to" is empty', () => {
    expect(applyRules(['r', 'a', 'k'], [{ from: 'r', to: '' }])).toEqual(['a', 'k']);
  });
});

describe('generateCandidates', () => {
  it('finds дом for the heard "ком" thanks to the д→к rule', () => {
    const dict = [
      { text: 'кот', lang: 'ru' as const },
      { text: 'дом', lang: 'ru' as const },
      { text: 'сок', lang: 'ru' as const },
    ];
    const [top] = generateCandidates('ком', dict, dToK);
    expect(top?.entry.text).toBe('дом');
    expect(top?.score).toBeGreaterThan(0.95);
    expect(top?.viaRules).toBe(true);
  });

  it('allows several alternatives for the same sound and dropped sounds', () => {
    const rules: SubstitutionRule[] = [
      { from: 'd', to: 't' },
      { from: 'd', to: 'k' },
      { from: 'l', to: '' },
      { from: 'b', to: 'p' },
    ];
    const dict = [{ text: 'дом', lang: 'ru' as const }, { text: 'хлеб', lang: 'ru' as const }, { text: 'сок', lang: 'ru' as const }];
    expect(generateCandidates('том', dict, rules)[0]?.entry.text).toBe('дом');
    expect(generateCandidates('ком', dict, rules)[0]?.entry.text).toBe('дом');
    const [bread] = generateCandidates('хеп', dict, rules);
    expect(bread?.entry.text).toBe('хлеб');
    expect(bread?.score).toBeGreaterThan(0.95);
  });

  it('finds dame for the heard "kame" in Spanish', () => {
    const dict = [
      { text: 'cama', lang: 'es' as const },
      { text: 'dame', lang: 'es' as const },
      { text: 'mesa', lang: 'es' as const },
    ];
    expect(generateCandidates('kame', dict, dToK)[0]?.entry.text).toBe('dame');
  });

  it('ignores rules limited to another language', () => {
    const ruOnly: SubstitutionRule[] = [{ from: 'd', to: 'k', languages: ['ru'] }];
    const dict = [{ text: 'dame', lang: 'es' as const }];
    expect(generateCandidates('kame', dict, ruOnly)[0]?.viaRules).toBe(false);
  });

  it('matches mixed ru+es phrases, applying rules per word language', () => {
    const esOnly: SubstitutionRule[] = [{ from: 'd', to: 'k', languages: ['es'] }];
    const dict = [{ text: 'Дай мне helado' }, { text: 'Я хочу agua' }];
    const [top] = generateCandidates('дай мне helako', dict, esOnly);
    expect(top?.entry.text).toBe('Дай мне helado');
    expect(top?.score).toBeGreaterThan(0.95);
  });
});

describe('normalizeForCompare', () => {
  it('ignores case, ё, accents and punctuation but keeps ñ', () => {
    expect(normalizeForCompare('Ёжик, ¡Mañana está!')).toBe('ежик mañana esta');
  });
});

import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import es from './locales/es.json';
import ru from './locales/ru.json';

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function keys(obj: object, prefix = ''): Set<string> {
  const out = new Set<string>();
  for (const [k, v] of Object.entries(obj)) {
    const path = `${prefix}${k.replace(PLURAL_SUFFIX, '')}`;
    if (v && typeof v === 'object') keys(v, `${path}.`).forEach((x) => out.add(x));
    else out.add(path);
  }
  return out;
}

describe('translations', () => {
  it.each([['ru', ru], ['es', es]])('%s has exactly the same keys as en', (_, locale) => {
    expect([...keys(locale)].sort()).toEqual([...keys(en)].sort());
  });
});

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { generateCandidates, normalizeForCompare, type DictionaryEntry, type SubstitutionRule } from '@hearme/core';
import {
  RECORDINGS_DIR, REPO_ROOT, RESULTS_DIR, geminiMimeType, latestTakes, readManifest, readProfile, readPrompts,
  type Category, type ManifestEntry, type Profile,
} from './data.ts';
import { Gemini, describeError, type CallResult, type Part } from './gemini.ts';

type Approach = 'A' | 'A0' | 'B';

const APPROACHES: Record<Approach, string> = {
  A: 'one call: audio + his rules + vocabulary → interpretation',
  A0: 'one call: audio + his rules, no vocabulary (unknown words)',
  B: 'verbatim transcription → local rule-based candidates → Gemini re-ranking',
};

interface Interpretation {
  heard: string;
  candidates: { text: string; segments: { text: string; lang: string }[]; confidence: number }[];
}

interface Result {
  model: string;
  approach: Approach;
  promptId: string;
  category: Category;
  expected: string;
  heard: string;
  top3: string[];
  top1Correct: boolean;
  top3Correct: boolean;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  error?: string;
}

const segmentsSchema = {
  type: 'array',
  items: {
    type: 'object',
    properties: { text: { type: 'string' }, lang: { type: 'string', enum: ['ru', 'es', 'en'] } },
    required: ['text', 'lang'],
  },
};
const interpretationSchema = {
  type: 'object',
  properties: {
    heard: { type: 'string' },
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: { text: { type: 'string' }, segments: segmentsSchema, confidence: { type: 'number' } },
        required: ['text', 'segments', 'confidence'],
      },
    },
  },
  required: ['heard', 'candidates'],
};
const verbatimSchema = {
  type: 'object',
  properties: { heard: { type: 'string' }, segments: segmentsSchema },
  required: ['heard', 'segments'],
};

const LETTERS: Record<string, string> = {
  d: 'Russian д / Spanish d', k: 'Russian к / Spanish c, k, qu', t: 'Russian т / Spanish t', g: 'Russian г / Spanish g',
  r: 'Russian р / Spanish r', l: 'Russian л / Spanish l', s: 'Russian с / Spanish s, z, ce, ci', z: 'Russian з',
  ʃ: 'Russian ш, щ', ʒ: 'Russian ж', tʃ: 'Russian ч / Spanish ch', ts: 'Russian ц', x: 'Russian х / Spanish j, ge, gi',
  b: 'Russian б / Spanish b, v', p: 'Russian п / Spanish p', v: 'Russian в', f: 'Russian ф / Spanish f',
};

function describeRules(rules: SubstitutionRule[]): string {
  if (rules.length === 0) return 'No known sound substitutions yet.';
  return rules
    .map((r) => {
      const from = `/${r.from}/ (${LETTERS[r.from] ?? r.from})`;
      const to = r.to ? `/${r.to}/ (${LETTERS[r.to] ?? r.to})` : 'nothing (the sound is dropped)';
      const where = r.position && r.position !== 'any' ? ` at the ${r.position} of words` : '';
      const langs = r.languages?.length ? ` [${r.languages.join(', ')} only]` : '';
      return `- He says ${to} instead of ${from}${where}${langs}.`;
    })
    .join('\n');
}

function systemPrompt(profile: Profile): string {
  return [
    `You help ${profile.childDescription} be understood. He has a speech sound disorder,`,
    'so his pronunciation differs from standard Russian and Spanish in consistent ways.',
    'Known sound substitutions (what he says instead of the intended sound):',
    describeRules(profile.rules),
    'He sometimes mixes Russian and Spanish in one sentence.',
    'Always write Russian in Cyrillic and Spanish in Latin script with correct accents.',
  ].join('\n');
}

const INTERPRET_TASK = [
  'The audio is a short utterance by him. Work out what he INTENDED to say.',
  'Return:',
  '- heard: a literal transcription of the sounds exactly as he pronounced them, without correcting them;',
  '- candidates: up to 3 interpretations of what he meant, most likely first, as natural correctly-spelled text,',
  '  split into language segments, with a confidence between 0 and 1.',
].join('\n');

const VERBATIM_TASK = [
  'Transcribe EXACTLY the sounds he produces in the audio, even if they are not real words.',
  'Do NOT correct his pronunciation and do NOT guess what he meant.',
  'Use Cyrillic for Russian-sounding speech and Latin script for Spanish-sounding speech.',
].join('\n');

function vocabularyBlock(dictionary: DictionaryEntry[]): string {
  return `He often uses these words and phrases (the list is not exhaustive):\n${dictionary.map((d) => d.text).join('; ')}`;
}

function toResult(
  base: Pick<Result, 'model' | 'approach' | 'promptId' | 'category' | 'expected'>,
  calls: CallResult<unknown>[],
  interpretation: Interpretation,
  heard: string,
): Result {
  const top3 = interpretation.candidates.slice(0, 3).map((c) => c.text);
  const expected = normalizeForCompare(base.expected);
  const correct = top3.map((t) => normalizeForCompare(t) === expected);
  const costs = calls.map((c) => c.costUsd);
  return {
    ...base,
    heard,
    top3,
    top1Correct: correct[0] ?? false,
    top3Correct: correct.some(Boolean),
    latencyMs: calls.reduce((s, c) => s + c.latencyMs, 0),
    inputTokens: calls.reduce((s, c) => s + c.inputTokens, 0),
    outputTokens: calls.reduce((s, c) => s + c.outputTokens, 0),
    costUsd: costs.includes(null) ? null : costs.reduce<number>((s, c) => s + (c ?? 0), 0),
  };
}

async function evaluateOne(
  gemini: Gemini,
  model: string,
  approach: Approach,
  rec: ManifestEntry,
  profile: Profile,
  dictionary: DictionaryEntry[],
): Promise<Result> {
  const base = { model, approach, promptId: rec.promptId, category: rec.category, expected: rec.text };
  const audio: Part = {
    type: 'audio',
    data: readFileSync(join(RECORDINGS_DIR, rec.file)).toString('base64'),
    mime_type: geminiMimeType(rec.mimeType),
  };
  const system = systemPrompt(profile);
  // "hear>rerank" uses one model for listening and another for the text-only re-ranking step.
  const [hearModel = model, rerankModel = hearModel] = model.split('>');

  if (approach === 'A' || approach === 'A0') {
    const task = approach === 'A' ? `${INTERPRET_TASK}\n\n${vocabularyBlock(dictionary)}` : INTERPRET_TASK;
    const call = await gemini.json<Interpretation>(hearModel, system, [audio, { type: 'text', text: task }], interpretationSchema);
    return toResult(base, [call], call.data, call.data.heard);
  }

  const verbatim = await gemini.json<{ heard: string }>(hearModel, system, [audio, { type: 'text', text: VERBATIM_TASK }], verbatimSchema);
  const local = generateCandidates(verbatim.data.heard, dictionary, profile.rules, { limit: 8 });
  const rerankTask = [
    `Literal transcription of what he said: "${verbatim.data.heard}"`,
    'Candidates from his personal vocabulary, ranked by sound similarity after applying his sound substitutions:',
    ...local.map((c, i) => `${i + 1}. ${c.entry.text} (similarity ${c.score.toFixed(2)}${c.viaRules ? ', explained by his substitutions' : ''})`),
    'He may also have meant something that is not in this list.',
    INTERPRET_TASK.replace('The audio is a short utterance by him. ', ''),
    'Set "heard" to the literal transcription above.',
  ].join('\n');
  const rerank = await gemini.json<Interpretation>(rerankModel, system, [{ type: 'text', text: rerankTask }], interpretationSchema);
  return toResult(base, [verbatim, rerank], rerank.data, verbatim.data.heard);
}

async function runPool<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

const pct = (n: number, d: number) => (d === 0 ? '–' : `${Math.round((100 * n) / d)} %`);
const usd = (n: number) => `$${n < 0.01 ? n.toFixed(5) : n.toFixed(2)}`;

function buildReport(results: Result[], models: string[], approaches: Approach[], perDay: number): string {
  const lines: string[] = ['# HearMe — Phase 0 evaluation', '', `Generated ${new Date().toISOString()}`, ''];
  lines.push('## Approaches', '', ...approaches.map((a) => `- **${a}**: ${APPROACHES[a]}`), '');
  lines.push(
    '## Accuracy, latency and cost',
    '',
    `| Model | Approach | Group | n | Top-1 | Top-3 | Avg latency | Cost / utterance | Est. / month (${perDay}/day) | Errors |`,
    '|---|---|---|---|---|---|---|---|---|---|',
  );
  const categories: (Category | 'all')[] = ['ru', 'es', 'mixed', 'custom', 'all'];
  for (const model of models) {
    for (const approach of approaches) {
      for (const cat of categories) {
        const group = results.filter((r) => r.model === model && r.approach === approach && (cat === 'all' || r.category === cat));
        if (group.length === 0) continue;
        const ok = group.filter((r) => !r.error);
        const costs = ok.map((r) => r.costUsd).filter((c): c is number => c !== null);
        const avgCost = costs.length ? costs.reduce((s, c) => s + c, 0) / costs.length : null;
        const avgLatency = ok.length ? Math.round(ok.reduce((s, r) => s + r.latencyMs, 0) / ok.length) : 0;
        lines.push(
          `| ${model} | ${approach} | ${cat === 'all' ? '**all**' : cat} | ${group.length} | ${pct(ok.filter((r) => r.top1Correct).length, group.length)} | ${pct(ok.filter((r) => r.top3Correct).length, group.length)} | ${(avgLatency / 1000).toFixed(1)} s | ${avgCost === null ? '?' : usd(avgCost)} | ${avgCost === null ? '?' : usd(avgCost * perDay * 30)} | ${group.length - ok.length} |`,
        );
      }
    }
  }

  const misses = results.filter((r) => r.error || !r.top1Correct);
  lines.push('', '## Misses (not correct at top-1)', '', 'Use these to discover new sound substitutions for data/profile.json.', '');
  lines.push('| Model | Approach | Meant | Heard (literal) | Top-3 | Error |', '|---|---|---|---|---|---|');
  for (const r of misses) {
    lines.push(`| ${r.model} | ${r.approach} | ${r.expected} | ${r.heard} | ${r.top3.join(' · ')} | ${r.error ?? ''} |`);
  }
  return lines.join('\n');
}

function buildDictionary(recordings: ManifestEntry[]): DictionaryEntry[] {
  const prompts = readPrompts();
  const entries: DictionaryEntry[] = [
    ...prompts.ru.map((text) => ({ text, lang: 'ru' as const })),
    ...prompts.es.map((text) => ({ text, lang: 'es' as const })),
    ...prompts.mixed.map((text) => ({ text })),
    ...recordings.filter((r) => r.category === 'custom').map((r) => ({ text: r.text })),
  ];
  const seen = new Set<string>();
  return entries.filter((e) => !seen.has(e.text) && seen.add(e.text));
}

async function main(): Promise<void> {
  for (const name of ['.env.local', '.env']) {
    const envFile = join(REPO_ROOT, name);
    if (existsSync(envFile)) process.loadEnvFile(envFile);
  }

  const { values } = parseArgs({
    options: {
      models: { type: 'string', default: process.env.HEARME_MODELS ?? 'gemini-3.5-flash-lite' },
      approaches: { type: 'string', default: 'A,A0,B' },
      category: { type: 'string' },
      limit: { type: 'string' },
      thinking: { type: 'string', default: 'low' },
      concurrency: { type: 'string', default: '3' },
      'per-day': { type: 'string', default: '100' },
      check: { type: 'boolean', default: false },
    },
  });

  const models = values.models.split(',').map((m) => m.trim()).filter(Boolean);
  const approaches = values.approaches.split(',').map((a) => a.trim()) as Approach[];
  const unknown = approaches.filter((a) => !(a in APPROACHES));
  if (unknown.length) throw new Error(`Unknown approach(es): ${unknown.join(', ')}. Use A, A0, B.`);

  let recordings = latestTakes(readManifest());
  if (values.category) recordings = recordings.filter((r) => r.category === values.category);
  if (values.limit) recordings = recordings.slice(0, Number(values.limit));
  const missing = recordings.filter((r) => !existsSync(join(RECORDINGS_DIR, r.file)));
  if (missing.length) throw new Error(`Missing audio files: ${missing.map((m) => m.file).join(', ')}`);

  const profile = readProfile();
  const dictionary = buildDictionary(recordings);
  const calls = recordings.length * models.length * approaches.reduce((s, a) => s + (a === 'B' ? 2 : 1), 0);
  console.log(`${recordings.length} recordings × ${models.length} model(s) × [${approaches.join(', ')}] → ${calls} Gemini calls`);
  console.log(`Sound rules: ${profile.rules.map((r) => `${r.from}→${r.to || '∅'}`).join(', ') || 'none'} · vocabulary: ${dictionary.length} entries`);

  if (recordings.length === 0) {
    console.log('No recordings yet. Run `npm run spike:record` and record some words first.');
    return;
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set. Copy .env.example to .env.local and add your key.');
  if (values.check) return;

  const gemini = new Gemini(apiKey, values.thinking);
  const jobs = models.flatMap((model) => approaches.flatMap((approach) => recordings.map((rec) => ({ model, approach, rec }))));
  let done = 0;
  const results = await runPool(jobs, Number(values.concurrency), async ({ model, approach, rec }) => {
    let result: Result;
    try {
      result = await evaluateOne(gemini, model, approach, rec, profile, dictionary);
    } catch (err) {
      result = {
        model, approach, promptId: rec.promptId, category: rec.category, expected: rec.text, heard: '', top3: [],
        top1Correct: false, top3Correct: false, latencyMs: 0, inputTokens: 0, outputTokens: 0, costUsd: null,
        error: describeError(err).replace(/\s+/g, ' ').slice(0, 200),
      };
    }
    process.stdout.write(`\r${++done}/${jobs.length}`);
    return result;
  });
  process.stdout.write('\n');

  const outDir = join(RESULTS_DIR, new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(outDir, { recursive: true });
  const report = buildReport(results, models, approaches, Number(values['per-day']));
  writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 2));
  writeFileSync(join(outDir, 'report.md'), report);
  console.log(`\n${report}\n\nSaved to ${outDir}`);
}

main().catch((err: Error) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});

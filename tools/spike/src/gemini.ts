import { GoogleGenAI } from '@google/genai';

/** USD per 1M tokens (paid tier). Update from https://aistudio.google.com/docs/pricing. */
const PRICES: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
  'gemini-3.8-flash': { input: 0.75, output: 3.75 },
  'gemini-helium': { input: 1.5, output: 7.5 },
  'gemini-4-hydrogen': { input: 1.5, output: 7.5 },
};

export interface CallResult<T> {
  data: T;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  /** null when the model's price is unknown. */
  costUsd: number | null;
}

export type Part =
  | { type: 'text'; text: string }
  | { type: 'audio'; data: string; mime_type: string };

export class Gemini {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, private readonly thinkingLevel: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async json<T>(model: string, system: string, input: Part[], schema: object): Promise<CallResult<T>> {
    const started = performance.now();
    const interaction = await withRetry(() =>
      this.client.interactions.create({
        model,
        system_instruction: system,
        input: input as never,
        response_format: { type: 'text', mime_type: 'application/json', schema } as never,
        generation_config: { thinking_level: this.thinkingLevel },
        // Do not keep the child's audio on Google's servers (default is 55 days on paid tier).
        store: false,
      }),
    );
    const latencyMs = Math.round(performance.now() - started);
    const usage = interaction.usage ?? {};
    const inputTokens = usage.total_input_tokens ?? 0;
    // Thinking tokens are billed as output.
    const outputTokens = (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0);
    const price = PRICES[model];
    const costUsd = price ? (inputTokens * price.input + outputTokens * price.output) / 1e6 : null;
    const text = interaction.output_text ?? '';
    return { data: JSON.parse(text) as T, latencyMs, inputTokens, outputTokens, costUsd };
  }
}

/** Extracts Google's error message (e.g. "API key not valid") from SDK errors. */
export function describeError(err: unknown): string {
  const body = (err as { body?: unknown }).body;
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body) as unknown;
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const message = (first as { error?: { message?: string } })?.error?.message;
      if (message) return message;
    } catch {
      // Fall through to the generic message.
    }
  }
  return (err as Error).message ?? String(err);
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      const status = (err as { status?: number }).status;
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 2 ** i * 1000));
    }
  }
}

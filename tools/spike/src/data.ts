import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SubstitutionRule } from '@hearme/core';

export type Category = 'ru' | 'es' | 'mixed' | 'custom';

export interface ManifestEntry {
  file: string;
  promptId: string;
  category: Category;
  /** What the child meant to say. */
  text: string;
  mimeType: string;
  sizeBytes: number;
  recordedAt: string;
}

export interface Profile {
  childDescription: string;
  rules: SubstitutionRule[];
}

export const SPIKE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = join(SPIKE_DIR, '..', '..');
export const DATA_DIR = join(SPIKE_DIR, 'data');
export const RECORDINGS_DIR = join(DATA_DIR, 'recordings');
export const MANIFEST_FILE = join(DATA_DIR, 'manifest.jsonl');
export const RESULTS_DIR = join(DATA_DIR, 'results');

export function readManifest(): ManifestEntry[] {
  if (!existsSync(MANIFEST_FILE)) return [];
  return readFileSync(MANIFEST_FILE, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ManifestEntry);
}

/** Keeps only the newest take of each prompt (re-recording replaces the old take). */
export function latestTakes(entries: ManifestEntry[]): ManifestEntry[] {
  const byPrompt = new Map<string, ManifestEntry>();
  for (const e of entries) {
    const prev = byPrompt.get(e.promptId);
    if (!prev || prev.recordedAt < e.recordedAt) byPrompt.set(e.promptId, e);
  }
  return [...byPrompt.values()].sort((a, b) => a.promptId.localeCompare(b.promptId));
}

export function readProfile(): Profile {
  const local = join(DATA_DIR, 'profile.json');
  const file = existsSync(local) ? local : join(SPIKE_DIR, 'profile.example.json');
  return JSON.parse(readFileSync(file, 'utf8')) as Profile;
}

export function readPrompts(): Record<'ru' | 'es' | 'mixed', string[]> {
  return JSON.parse(readFileSync(join(SPIKE_DIR, 'prompts.json'), 'utf8'));
}

export function extensionFor(mimeType: string): string {
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a';
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  return 'bin';
}

/** Gemini lists audio/m4a but not audio/mp4, which is what iOS Safari records. */
export function geminiMimeType(mimeType: string): string {
  const base = mimeType.split(';')[0]!.trim();
  return base === 'audio/mp4' || base === 'audio/x-m4a' ? 'audio/m4a' : base;
}

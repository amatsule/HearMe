import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig, type Plugin } from 'vite';
import { MANIFEST_FILE, RECORDINGS_DIR, extensionFor, readManifest, type Category, type ManifestEntry } from './src/data.ts';

const CATEGORIES: Category[] = ['ru', 'es', 'mixed', 'custom'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) reject(new Error('Recording too large'));
      else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

/** Saves recordings to tools/spike/data (git-ignored) so child audio never leaves this computer except for evaluation. */
function recordingsApi(): Plugin {
  return {
    name: 'hearme-recordings-api',
    configureServer(server) {
      server.middlewares.use('/api/manifest', (_req, res) => sendJson(res, 200, readManifest()));
      server.middlewares.use('/api/recordings', async (req, res) => {
        if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
        try {
          const url = new URL(req.url ?? '', 'https://local');
          const promptId = url.searchParams.get('promptId') ?? '';
          const category = url.searchParams.get('category') as Category;
          const text = (url.searchParams.get('text') ?? '').trim();
          const mimeType = req.headers['content-type'] ?? 'application/octet-stream';
          if (!/^[\w-]+$/.test(promptId) || !CATEGORIES.includes(category) || !text) {
            return sendJson(res, 400, { error: 'promptId, category and text are required' });
          }
          const audio = await readBody(req);
          if (audio.length === 0) return sendJson(res, 400, { error: 'Empty recording' });

          mkdirSync(RECORDINGS_DIR, { recursive: true });
          const recordedAt = new Date().toISOString();
          const file = `${promptId}__${recordedAt.replace(/[:.]/g, '-')}.${extensionFor(mimeType)}`;
          writeFileSync(join(RECORDINGS_DIR, file), audio);
          const entry: ManifestEntry = { file, promptId, category, text, mimeType, sizeBytes: audio.length, recordedAt };
          appendFileSync(MANIFEST_FILE, `${JSON.stringify(entry)}\n`);
          sendJson(res, 201, entry);
        } catch (err) {
          sendJson(res, 500, { error: (err as Error).message });
        }
      });
    },
  };
}

export default defineConfig({
  // HTTPS is required for microphone access from the iPhone over the local network.
  plugins: [basicSsl(), recordingsApi()],
  server: { host: true, port: 5173 },
});

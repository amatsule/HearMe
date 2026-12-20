import prompts from '../prompts.json';
import type { Category, ManifestEntry } from './data.ts';

const MAX_SECONDS = 15;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ui = {
  tabs: $('tabs'), total: $('total'), progress: $('progress'), target: $('target'), badge: $('badge'),
  custom: $('custom'), customText: $<HTMLInputElement>('customText'), rec: $<HTMLButtonElement>('rec'),
  status: $('status'), prev: $<HTMLButtonElement>('prev'), next: $<HTMLButtonElement>('next'),
  play: $<HTMLButtonElement>('play'), save: $<HTMLButtonElement>('save'), player: $<HTMLAudioElement>('player'),
};

const lists: Record<Exclude<Category, 'custom'>, string[]> = prompts;
const state = {
  category: 'ru' as Category,
  index: 0,
  recorded: new Set<string>(),
  stream: null as MediaStream | null,
  recorder: null as MediaRecorder | null,
  take: null as Blob | null,
  takeUrl: '',
  timer: 0,
};

function promptId(category: Category, index: number): string {
  return category === 'custom' ? `custom-${Date.now()}` : `${category}-${String(index + 1).padStart(2, '0')}`;
}

function currentText(): string {
  return state.category === 'custom' ? ui.customText.value.trim() : lists[state.category][state.index] ?? '';
}

function setStatus(text: string, isError = false): void {
  ui.status.textContent = text;
  ui.status.classList.toggle('error', isError);
}

function clearTake(): void {
  ui.player.pause();
  ui.player.removeAttribute('src');
  ui.player.hidden = true;
  if (state.takeUrl) URL.revokeObjectURL(state.takeUrl);
  state.take = null;
  state.takeUrl = '';
  ui.play.disabled = true;
  ui.save.disabled = true;
}

function render(): void {
  for (const btn of ui.tabs.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.cat === state.category);
  }
  const cat = state.category;
  ui.custom.hidden = cat !== 'custom';
  ui.prev.disabled = cat === 'custom' || state.index === 0;
  ui.next.disabled = cat === 'custom' || state.index >= lists[cat].length - 1;
  if (cat === 'custom') {
    ui.progress.textContent = 'Spontaneous phrase: record first, then type what he meant.';
    ui.target.textContent = '';
    ui.badge.textContent = '';
  } else {
    const list = lists[cat];
    const done = list.filter((_, i) => state.recorded.has(promptId(cat, i))).length;
    ui.progress.textContent = `${state.index + 1} / ${list.length} · ${done} recorded`;
    ui.target.textContent = currentText();
    ui.badge.textContent = state.recorded.has(promptId(cat, state.index)) ? '✓ recorded (recording again replaces it)' : '';
  }
  ui.total.textContent = `${state.recorded.size} saved`;
}

function pickMimeType(): string {
  // WebM/Opus where available (Chrome, Firefox, newer Safari), otherwise MP4/AAC (older iOS Safari).
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

async function startRecording(): Promise<void> {
  clearTake();
  try {
    // Reuse the stream so iOS does not ask for microphone permission every time.
    if (!state.stream) {
      ui.rec.disabled = true;
      setStatus('Waiting for microphone permission…');
      state.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  } catch (err) {
    setStatus(`Microphone not available: ${(err as Error).message}`, true);
    return;
  } finally {
    ui.rec.disabled = false;
  }
  const mimeType = pickMimeType();
  const recorder = new MediaRecorder(state.stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  const startedAt = performance.now();
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    clearTimeout(state.timer);
    ui.rec.classList.remove('recording');
    ui.rec.textContent = '● Record';
    const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
    const take = new Blob(chunks, { type: recorder.mimeType || mimeType });
    if (take.size < 1000) {
      setStatus('Nothing was recorded. Check the microphone and try again.', true);
      return;
    }
    state.take = take;
    state.takeUrl = URL.createObjectURL(take);
    ui.player.src = state.takeUrl;
    ui.player.hidden = false;
    ui.play.disabled = false;
    ui.save.disabled = false;
    setStatus(`Recorded ${seconds} s. Listen with ▶ Play, then ✓ Save, or record again.`);
  };
  recorder.start();
  state.recorder = recorder;
  state.timer = window.setTimeout(() => recorder.state === 'recording' && recorder.stop(), MAX_SECONDS * 1000);
  ui.rec.classList.add('recording');
  ui.rec.textContent = '■ Stop';
  setStatus('Recording…');
}

async function save(): Promise<void> {
  const text = currentText();
  if (!state.take) return;
  if (!text) return setStatus('Type what he meant to say first.', true);
  ui.save.disabled = true;
  setStatus('Saving…');
  const id = promptId(state.category, state.index);
  const query = new URLSearchParams({ promptId: id, category: state.category, text });
  try {
    const res = await fetch(`/api/recordings?${query}`, {
      method: 'POST',
      headers: { 'Content-Type': state.take.type || 'application/octet-stream' },
      body: state.take,
    });
    if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
    state.recorded.add(id);
    clearTake();
    if (state.category === 'custom') {
      ui.customText.value = '';
      setStatus('Saved ✓');
    } else if (state.index < lists[state.category].length - 1) {
      state.index++;
      setStatus('Saved ✓ Next word.');
    } else {
      setStatus('Saved ✓ That was the last one in this list.');
    }
    render();
  } catch (err) {
    ui.save.disabled = false;
    setStatus(`Saving failed: ${(err as Error).message}`, true);
  }
}

ui.rec.addEventListener('click', () => {
  if (state.recorder?.state === 'recording') state.recorder.stop();
  else void startRecording();
});
ui.play.addEventListener('click', () => {
  if (!state.takeUrl) return;
  ui.player.currentTime = 0;
  ui.player.play().catch((err: Error) => setStatus(`Playback failed: ${err.name}: ${err.message}`, true));
});
ui.save.addEventListener('click', () => void save());
ui.prev.addEventListener('click', () => { state.index--; clearTake(); render(); });
ui.next.addEventListener('click', () => { state.index++; clearTake(); render(); });
ui.tabs.addEventListener('click', (e) => {
  const cat = (e.target as HTMLElement).dataset.cat as Category | undefined;
  if (!cat) return;
  state.category = cat;
  state.index = 0;
  clearTake();
  setStatus('Tap Record, let him say the word, tap Stop.');
  render();
});

async function init(): Promise<void> {
  if (!window.isSecureContext || !navigator.mediaDevices) {
    setStatus('Open this page via https:// to allow the microphone.', true);
  }
  try {
    const entries = (await (await fetch('/api/manifest')).json()) as ManifestEntry[];
    for (const e of entries) state.recorded.add(e.promptId);
  } catch {
    setStatus('Could not load saved recordings.', true);
  }
  render();
}

void init();

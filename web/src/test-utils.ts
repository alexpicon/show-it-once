import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { Speech } from '../../skeleton/src/speech.js';
import { mountApp } from './app.js';

export const key = (k: string) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true }));

export function fakeSynth() {
  const spoken: string[] = [];
  const synth = { cancel: vi.fn(), speak: (u: { text: string }) => spoken.push(u.text) };
  return { synth: synth as unknown as SpeechSynthesis, spoken };
}

/** Loads index.html into the jsdom document and mounts the app. */
export function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  } as Storage;
}

export function boot(dwellMs = 1000, storage: Storage = memStorage()) {
  const html = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  document.documentElement.innerHTML = html;
  const { synth, spoken } = fakeSynth();
  const app = mountApp(document, { speech: new Speech(synth), dwellMs, storage });
  return { app, spoken };
}

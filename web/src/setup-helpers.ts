import { readFileSync } from 'node:fs';
import { Speech } from '../../skeleton/src/speech.js';
import { mountApp, type AppOptions } from './app.js';
import { memStorage, fakeSynth } from './test-utils.js';
import type { SetupClock } from './switch-setup.js';

/** A manual clock: time moves only when advance() is called. */
export function fakeClock() {
  let t = 0; let id = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const clock: SetupClock = {
    now: () => t,
    setTimeout: (fn, ms) => { timers.set(++id, { at: t + ms, fn }); return id; },
    clearTimeout: (i) => void timers.delete(i as number),
  };
  const advance = async (ms: number) => {
    const end = t + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]); t = next[1].at; next[1].fn();
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    }
    t = end;
  };
  return { clock, advance };
}

export function bootSetup(randoms: number[] = [0, 0.5, 1, 0, 0.5], storage = memStorage(), extra: AppOptions = {}) {
  const html = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  document.documentElement.innerHTML = html;
  const { synth, spoken } = fakeSynth();
  const fc = fakeClock();
  const cues: number[] = [];
  let r = 0;
  const app = mountApp(document, { speech: new Speech(synth), storage, setupClock: fc.clock, random: () => randoms[r++ % randoms.length], beep: () => cues.push(fc.clock.now()), ...extra });
  return { app, spoken, storage, cues, ...fc };
}
export const $ = (id: string) => document.getElementById(id)!;


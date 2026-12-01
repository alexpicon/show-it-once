import { describe, it, expect, vi } from 'vitest';
import { boot, key, memStorage } from './test-utils.js';
import { SwitchSetup, SCAN_TIME_KEY, type SetupClock } from './switch-setup.js';
import { scanTimeFromDelays } from '../../skeleton/src/calibration.js';
import { mountApp } from './app.js';
import { Speech } from '../../skeleton/src/speech.js';
import { fakeSynth } from './test-utils.js';
import { readFileSync } from 'node:fs';

/** A manual clock: time moves only when advance() is called. */
function fakeClock() {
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

function bootSetup(randoms: number[] = [0, 0.5, 1, 0, 0.5], storage = memStorage()) {
  const html = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  document.documentElement.innerHTML = html;
  const { synth, spoken } = fakeSynth();
  const fc = fakeClock();
  const cues: number[] = [];
  let r = 0;
  const app = mountApp(document, { speech: new Speech(synth), storage, setupClock: fc.clock, random: () => randoms[r++ % randoms.length], beep: () => cues.push(fc.clock.now()) });
  return { app, spoken, storage, cues, ...fc };
}
const $ = (id: string) => document.getElementById(id)!;

describe('switch setup (fake clock)', () => {
  it('plays 5 cues at gaps of 1.5 to 3 s and measures each press delay', async () => {
    const { app, cues, advance, spoken } = bootSetup([0, 0.5, 1, 0, 0.5]);
    $('setup-open').click();
    expect(spoken).toContain('Press your switch when you hear the beep.');
    const delays = [300, 400, 500, 600, 700];
    for (let n = 0; n < 5; n++) {
      while (cues.length <= n) await advance(1);
      await advance(delays[n]);
      key(' ');
      await advance(0);
    }
    await vi.waitFor(() => expect($('setup-result').textContent).toMatch(/scan time/));
    expect(cues.length).toBe(5);
    expect(app.setup.delays).toEqual(delays);
    // random 0, 0.5, 1 give gaps of 1.5 s, 2.25 s and 3 s after the previous press
    const gaps = cues.map((c, i) => c - (i === 0 ? 0 : cues[i - 1] + delays[i - 1]));
    expect(gaps).toEqual([1500, 2250, 3000, 1500, 2250]);
    expect(spoken).toContain('Your scan time is 1.2 seconds');
  });
  it('uses scanTimeFromDelays, speaks and shows the result, saves it, and sets the menu', async () => {
    const { app, advance, spoken, storage } = bootSetup([0]);
    $('setup-open').click();
    const delays = [1000, 1200, 1400, 1600, 2000];
    for (const d of delays) { await advance(1500); await advance(d); key(' '); await advance(0); }
    await vi.waitFor(() => expect(app.setup.active).toBe(false));
    const ms = scanTimeFromDelays(delays);
    expect(ms).toBe(2500);
    expect(app.setup.delays).toEqual(delays);
    expect($('setup-result').textContent).toBe('Your scan time is 2.5 seconds.');
    expect(spoken).toContain('Your scan time is 2.5 seconds');
    expect(($('sio-speed') as HTMLInputElement).value).toBe('2500');
    expect(app.menu.scanner.dwellMs).toBe(2500);
    expect(storage.getItem(SCAN_TIME_KEY)).toBe('2500');
    expect($('setup').hidden).toBe(true);
  });
  it('counts a missed cue (no press in 5 s) as 5000', async () => {
    const { app, advance } = bootSetup([0]);
    $('setup-open').click();
    await advance(1500);
    await advance(5000);
    expect(app.setup.delays).toEqual([5000]);
  });
  it('ignores a press before the first cue', async () => {
    const { app, advance } = bootSetup([0]);
    $('setup-open').click();
    key(' ');
    await advance(1500);
    await advance(200);
    key(' ');
    await advance(0);
    expect(app.setup.delays).toEqual([200]);
  });
  it('Escape cancels, keeps the old time and saves nothing, and Space and Escape work after', async () => {
    const { app, advance, storage } = bootSetup([0]);
    app.menu.setScanTime(3000);
    $('setup-open').click();
    await advance(1500); await advance(100); key(' '); await advance(0);
    key('Escape');
    await vi.waitFor(() => expect($('setup').hidden).toBe(true));
    expect(app.menu.scanner.dwellMs).toBe(3000);
    expect(storage.getItem(SCAN_TIME_KEY)).toBeNull();
    expect($('setup-result').textContent).toMatch(/cancelled/);
    expect($('setup-open').hidden).toBe(false);
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
    key('Escape');
    expect(app.menu.scanner.state).not.toBe('scanning');
  });
  it('Space does not start the menu scan during setup', async () => {
    const { app, advance } = bootSetup([0]);
    $('setup-open').click();
    key(' ');
    expect(app.menu.scanner.state).not.toBe('scanning');
    await advance(0);
  });
  it('applies the saved scan time when the page loads', () => {
    const storage = memStorage();
    storage.setItem(SCAN_TIME_KEY, '3500');
    const { app } = bootSetup([0], storage);
    expect(app.menu.scanner.dwellMs).toBe(3500);
  });
  it('the setup panel is labelled, hidden by default, with 64px-class buttons and a Cancel', () => {
    boot();
    expect($('setup').hidden).toBe(true);
    expect($('setup').getAttribute('aria-labelledby')).toBe('setup-title');
    expect($('setup-open').textContent).toBe('Set up my switch');
    expect($('setup-cancel').textContent).toMatch(/Cancel/);
  });
  it('SwitchSetup can be cancelled while waiting for the first cue', async () => {
    const fc = fakeClock();
    const s = new SwitchSetup({ clock: fc.clock, random: () => 0, cue: () => {}, speak: () => {}, announce: () => {} });
    const p = s.run();
    s.cancel();
    expect(await p).toBeNull();
  });
});

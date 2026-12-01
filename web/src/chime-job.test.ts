import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { Speech } from '../../skeleton/src/speech.js';
import { mountApp } from './app.js';
import { fakeSynth, memStorage } from './test-utils.js';
import { HELP_CHIME } from './mixed.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function boot2(createAudio: () => never | null) {
  document.documentElement.innerHTML = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  const { synth, spoken } = fakeSynth();
  const app = mountApp(document, { speech: new Speech(synth), storage: memStorage(), createAudio: createAudio as never, chimeMs: 500 });
  return { app, spoken };
}
const ctx = () => {
  const log: string[] = [];
  return { log, make: () => ({ destination: {}, state: 'running', resume: async () => {}, createOscillator: () => ({ type: '', frequency: { value: 0 }, connect() {}, start: () => log.push('start'), stop: () => log.push('stop') }), createGain: () => ({ gain: { value: 0 }, connect() {} }), close: () => { log.push('close'); } }) };
};

describe('Help chime job', () => {
  it('is on the menu, plays the tone and says I need help', async () => {
    const c = ctx();
    const { app, spoken } = boot2(c.make as never);
    expect(document.getElementById('menu')!.textContent).toMatch(/Help chime/);
    const p = app.run(HELP_CHIME);
    await vi.advanceTimersByTimeAsync(600);
    await p;
    expect(spoken).toContain('I need help');
    expect(c.log).toContain('start');
    expect(c.log).toContain('stop');
    expect(document.getElementById('log')!.textContent).toMatch(/Play the help chime/);
  });
  it('says "I can\'t play sound." when audio is missing', async () => {
    const { app, spoken } = boot2(() => null);
    const p = app.run(HELP_CHIME);
    await vi.advanceTimersByTimeAsync(100);
    await p;
    expect(spoken).toContain("I can't play sound.");
  });
});

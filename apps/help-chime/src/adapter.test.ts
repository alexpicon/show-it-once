import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { HelpChimeAdapter, type AudioContextLike } from './adapter.js';
import { Engine } from '../../../skeleton/src/engine.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';

const step: Step = { id: 's1', action: 'alert', params: {}, expect: {} };
const skill: Skill = { version: 1, id: 'c', name: 'Help chime', spokenLabel: 'Help chime', kind: 'mixed', steps: [step] };

function fakeAudio() {
  const log: string[] = [];
  const ctx: AudioContextLike = {
    destination: {},
    createOscillator: () => ({ type: '', frequency: { value: 0 }, connect: () => {}, start: () => log.push('start'), stop: () => log.push('stop') }),
    createGain: () => ({ gain: { value: 0 }, connect: () => {} }),
    close: () => { log.push('close'); },
  };
  return { log, create: () => ctx };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('HelpChimeAdapter', () => {
  it('check fails with a plain reason when audio is not available', async () => {
    const a = new HelpChimeAdapter({ createContext: () => null });
    expect(await a.check(step)).toEqual({ ok: false, reason: "I can't play sound." });
  });
  it('check passes with audio, and fails for another action', async () => {
    const a = new HelpChimeAdapter({ createContext: fakeAudio().create });
    expect(await a.check(step)).toEqual({ ok: true });
    expect((await a.check({ ...step, action: 'click' })).ok).toBe(false);
  });
  it('run plays a tone, speaks, and goes quiet at the end', async () => {
    const f = fakeAudio(); const spoken: string[] = [];
    const a = new HelpChimeAdapter({ createContext: f.create, speak: (t) => spoken.push(t), durationMs: 1000 });
    const p = a.run(step);
    await vi.advanceTimersByTimeAsync(10);
    expect(f.log).toEqual(['start']);
    expect(spoken).toEqual(['I need help']);
    await vi.advanceTimersByTimeAsync(1000);
    await p;
    expect(f.log).toEqual(['start', 'stop', 'close']);
  });
  it('stop silences the tone mid-run and run ends', async () => {
    const f = fakeAudio();
    const a = new HelpChimeAdapter({ createContext: f.create, durationMs: 60000 });
    const p = a.run(step);
    await vi.advanceTimersByTimeAsync(10);
    await a.stop();
    await p;
    expect(f.log).toEqual(['start', 'stop', 'close']);
  });
  it('stop with nothing playing is safe', async () => {
    await expect(new HelpChimeAdapter({ createContext: () => null }).stop()).resolves.toBeUndefined();
  });
  it('the engine speaks the reason and plays nothing when sound is missing', async () => {
    const spoken: string[] = [];
    const out = await new Engine(new HelpChimeAdapter({ createContext: () => null }), { speak: (t) => spoken.push(t) }).run(skill);
    expect(out.status).toBe('failed');
    expect(spoken).toContain("I can't play sound.");
  });
});

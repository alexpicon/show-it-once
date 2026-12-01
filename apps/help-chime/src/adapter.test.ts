import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { HelpChimeAdapter, type AudioContextLike } from './adapter.js';
import { Engine } from '../../../skeleton/src/engine.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';

const step: Step = { id: 's1', action: 'alert', params: {}, expect: {} };
const skill: Skill = { version: 1, id: 'c', name: 'Help chime', spokenLabel: 'Help chime', kind: 'other', steps: [step] };

function fakeAudio(state = 'running', resume?: () => Promise<void>) {
  const log: string[] = [];
  const osc = { type: '', frequency: { value: 0 }, connect: () => {}, start: () => log.push('start'), stop: () => log.push('stop') };
  const ramps: Array<[string, number, number]> = [];
  const gain = {
    value: 1,
    setValueAtTime: (v: number, t: number) => ramps.push(['set', v, t]),
    linearRampToValueAtTime: (v: number, t: number) => ramps.push(['ramp', v, t]),
  };
  const ctx: AudioContextLike = {
    destination: {}, currentTime: 10, state,
    createOscillator: () => osc,
    createGain: () => ({ gain, connect: () => {} }),
    resume,
    close: () => { log.push('close'); },
  };
  return { log, osc, gain, ramps, create: () => ctx };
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
  it('uses a sine wave, gain never above 0.3, and ramps about 50 ms up and down', async () => {
    const f = fakeAudio();
    const a = new HelpChimeAdapter({ createContext: f.create, durationMs: 1000 });
    const p = a.run(step);
    await vi.advanceTimersByTimeAsync(1000);
    await p;
    expect(f.osc.type).toBe('sine');
    expect(f.ramps.length).toBeGreaterThanOrEqual(4);
    for (const [, v] of f.ramps) expect(v).toBeLessThanOrEqual(0.3);
    expect(Math.max(...f.ramps.map((r) => r[1]))).toBe(0.3);
    const up = f.ramps.find((r) => r[0] === 'ramp' && r[1] === 0.3)!;
    const down = f.ramps.find((r) => r[0] === 'ramp' && r[1] === 0)!;
    expect(up[2] - 10).toBeCloseTo(0.05, 2);
    expect(10 + 1 - down[2]).toBeCloseTo(0, 2);
    expect(f.ramps.find((r) => r[0] === 'set' && r[1] === 0.3)![2]).toBeCloseTo(10 + 1 - 0.05, 2);
    expect(f.gain.value).toBeLessThanOrEqual(0.3);
  });
  it('check fails with "I can\'t play sound." when the context is not running after resume()', async () => {
    const f = fakeAudio('suspended', async () => {});
    const a = new HelpChimeAdapter({ createContext: f.create });
    expect(await a.check(step)).toEqual({ ok: false, reason: "I can't play sound." });
    const g = fakeAudio('suspended', async () => { throw new Error('blocked'); });
    expect(await new HelpChimeAdapter({ createContext: g.create }).check(step)).toEqual({ ok: false, reason: "I can't play sound." });
    expect(f.log).toEqual(['close']);
  });
  it('STOP during resume(): no tone starts and no timer is left running', async () => {
    let release!: () => void;
    const f = fakeAudio('running', () => new Promise<void>((r) => { release = r; }));
    const spoken: string[] = [];
    const a = new HelpChimeAdapter({ createContext: f.create, speak: (t) => spoken.push(t), durationMs: 60000 });
    const p = a.run(step);
    await vi.advanceTimersByTimeAsync(10);
    await a.stop();
    release();
    await p;
    expect(f.log).not.toContain('start');
    expect(spoken).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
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

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Engine } from './engine.js';
import { FakeAdapter } from './fake-adapter.js';
import { armStepTimeoutMs } from './safety.js';
import type { Skill, Step } from './skill.js';

afterEach(() => vi.useRealTimers());
const io = () => ({ speak: vi.fn(), show: vi.fn(), cancelSpeech: vi.fn() });
const SLOW = 0.11; // 3.3 deg/s
const job120 = (): Skill => {
  const move: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0], [120, 0, 0, 0, 0]], speed: SLOW }, expect: {} };
  return { version: 1, id: 'k', name: 'Job', spokenLabel: 'Job', kind: 'arm', steps: [move] };
};

describe('arm step timeouts come from the path', () => {
  it('formula: travel / speed * 1.5 + 10 s (plus the slow ramp allowance)', () => {
    const s = job120().steps[0];
    const ms = armStepTimeoutMs(s)!;
    expect(ms).toBeGreaterThan((120 / 3.3) * 1.5 * 1000 + 10000 - 1);
    expect(armStepTimeoutMs({ id: 'x', action: 'click', params: {}, expect: {} })).toBeNull();
  });
  it('a 120-degree job in slow mode finishes (about 36 s, over the old 30 s limit)', async () => {
    vi.useFakeTimers();
    const a = new FakeAdapter(); a.runImpl = () => new Promise<void>((r) => setTimeout(r, (120 / 3.3) * 1000));
    const i = io();
    const p = new Engine(a, i).run(job120());
    await vi.advanceTimersByTimeAsync(40000);
    expect((await p).status).toBe('done');
    expect(i.speak).not.toHaveBeenCalledWith('This step took too long.');
  });
  it('a stuck fake arm still times out', async () => {
    vi.useFakeTimers();
    const a = new FakeAdapter(); a.runImpl = () => new Promise<void>(() => {});
    const i = io();
    const p = new Engine(a, i).run(job120());
    await vi.advanceTimersByTimeAsync(600000);
    expect((await p).status).toBe('failed');
    expect(i.speak).toHaveBeenCalledWith('This step took too long.');
  });
  it('screen steps keep the fixed timeout', async () => {
    vi.useFakeTimers();
    const a = new FakeAdapter(); a.runImpl = () => new Promise<void>(() => {});
    const sk: Skill = { version: 1, id: 'k', name: 'J', spokenLabel: 'J', kind: 'screen', steps: [{ id: 's', action: 'click', params: {}, expect: {} }] };
    const p = new Engine(a, io()).run(sk);
    await vi.advanceTimersByTimeAsync(31000);
    expect((await p).status).toBe('failed');
  });
});

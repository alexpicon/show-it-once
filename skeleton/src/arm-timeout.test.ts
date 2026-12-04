import { describe, it, expect, vi, afterEach } from 'vitest';
import { Engine } from './engine.js';
import { FakeAdapter } from './fake-adapter.js';
import { armStepTimeoutMs } from './safety.js';
import type { Skill, Step } from './skill.js';

afterEach(() => vi.useRealTimers());
const io = () => ({ speak: vi.fn(), show: vi.fn(), cancelSpeech: vi.fn() });
const SLOW = 0.0275; // 3.3 deg/s (of the 120 deg/s cap)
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

  describe('taught pace (params.times)', () => {
    const taught = (): Step => ({ id: 's1', action: 'move', expect: {}, params: { path: [[0, 0, 0, 0, 0, 100], [15, 0, 0, 0, 0, 100], [30, 0, 0, 0, 0, 100]], times: [0, 30, 60] } });
    it('is the taught duration (x3 in slow mode) times 1.5 plus 10 s, plus the ramp allowance', () => {
      const fast = armStepTimeoutMs(taught())!;
      const slow = armStepTimeoutMs(taught(), { slow: true })!;
      expect(fast).toBeGreaterThanOrEqual(60 * 1.5 * 1000 + 10000);
      expect(slow).toBeGreaterThanOrEqual(180 * 1.5 * 1000 + 10000);
      expect(slow - fast).toBeGreaterThanOrEqual(120 * 1.5 * 1000 - 1);
    });
    it('an engine run of a slow taught job (3 x 60 s) is not cut off when the adapter says slow', async () => {
      vi.useFakeTimers();
      const a = new FakeAdapter(); a.isSlow = () => true; a.runImpl = () => new Promise<void>((r) => setTimeout(r, 180000));
      const i = io();
      const p = new Engine(a, i).run({ ...job120(), steps: [taught()] });
      await vi.advanceTimersByTimeAsync(200000);
      expect((await p).status).toBe('done');
    });
    it('a segment taught faster than the caps counts at the cap', () => {
      const s: Step = { id: 's', action: 'move', expect: {}, params: { path: [[0, 0, 0, 0, 0, 0], [90, 0, 0, 0, 0, 0]], times: [0, 0.1] } };
      expect(armStepTimeoutMs(s)!).toBeGreaterThan((90 / 120) * 1.5 * 1000 + 10000);
    });
  });
});

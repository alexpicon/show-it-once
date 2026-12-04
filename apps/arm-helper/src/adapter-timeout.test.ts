import { describe, it, expect, vi, afterEach } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

afterEach(() => vi.useRealTimers());
class Sock implements SocketLike {
  readyState = 0; onopen: any = null; onmessage: any = null; onclose: any = null; onerror: any = null;
  constructor(public doneAfterMs: number | null) { queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
  send(d: string) {
    const c = JSON.parse(d);
    if (c.type === 'set_slow') { queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: 'slow', on: c.on }) })); return; }
    if (this.doneAfterMs !== null) setTimeout(() => this.onmessage?.({ data: JSON.stringify({ type: 'done', stepId: c.step.id }) }), this.doneAfterMs);
  }
  close() {}
}
const slow120: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0], [120, 0, 0, 0, 0]], speed: 0.05 }, expect: {} };

describe('ArmAdapter.run timeout follows the path', () => {
  it('an 80 s very slow move is not cut at the 60 s default and finishes', async () => {
    vi.useFakeTimers();
    const a = new ArmAdapter({ socketFactory: () => new Sock(80500) });
    const p = a.run(slow120);
    await vi.advanceTimersByTimeAsync(81000);
    await expect(p).resolves.toBeUndefined();
  });
  it('a stuck arm still times out', async () => {
    vi.useFakeTimers();
    const a = new ArmAdapter({ socketFactory: () => new Sock(null) });
    const p = a.run(slow120).catch((e) => e);
    await vi.advanceTimersByTimeAsync(600000);
    expect(String(await p)).toContain('lost the arm connection');
  });
});

describe('ArmAdapter.run timeout for a taught job', () => {
  const taught: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0, 100], [20, 0, 0, 0, 0, 100]], times: [0, 40] }, expect: {} };
  it('the default is not slow: it waits the taught time, not 3 times as long', async () => {
    vi.useFakeTimers();
    const a = new ArmAdapter({ socketFactory: () => new Sock(125000) });
    const p = a.run(taught).catch((e) => e);
    await vi.advanceTimersByTimeAsync(126000);
    expect(String(await p)).toContain('lost the arm connection');
  });
  it('after setSlow(true) it waits 3 times the taught time', async () => {
    vi.useFakeTimers();
    const a = new ArmAdapter({ socketFactory: () => new Sock(125000) });
    await a.setSlow(true);
    const p = a.run(taught);
    await vi.advanceTimersByTimeAsync(126000);
    await expect(p).resolves.toBeUndefined();
  });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Engine } from './engine.js';
import { FakeAdapter } from './fake-adapter.js';
import { MAX_SPEED } from './safety.js';
import { mk } from './test-helpers.js';

const io = () => ({ speak: vi.fn(), show: vi.fn(), cancelSpeech: vi.fn() });
const never = () => new Promise<void>(() => {});
afterEach(() => vi.useRealTimers());

describe('engine safety', () => {
  it('STOP during run calls adapter.stop, cancels speech, ends run', async () => {
    const a = new FakeAdapter(); a.runImpl = never; const i = io(); const e = new Engine(a, i);
    const p = e.run(mk(2));
    await new Promise((r) => setTimeout(r, 5));
    await e.stop();
    expect((await p).status).toBe('stopped');
    expect(a.calls).toContain('stop'); expect(a.calls).not.toContain('check:s2');
    expect(i.cancelSpeech).toHaveBeenCalled(); expect(e.busy).toBe(false);
  });
  it('STOP during check', async () => {
    const a = new FakeAdapter(); a.checkResult = () => new Promise(() => {}); const e = new Engine(a, io());
    const p = e.run(mk(1)); await new Promise((r) => setTimeout(r, 5)); await e.stop();
    expect((await p).status).toBe('stopped'); expect(a.calls).not.toContain('run:s1');
  });
  it('STOP when idle still halts adapter', async () => {
    const a = new FakeAdapter(); await new Engine(a, io()).stop(); expect(a.calls).toEqual(['stop']);
  });
  it('ignores a second run while one is active', async () => {
    const a = new FakeAdapter(); let release!: () => void;
    a.runImpl = () => new Promise<void>((r) => (release = r));
    const e = new Engine(a, io()); const p = e.run(mk(1));
    await new Promise((r) => setTimeout(r, 5));
    expect((await e.run(mk(1))).status).toBe('busy');
    release(); expect((await p).status).toBe('done');
    expect(a.calls.filter((c) => c === 'run:s1')).toHaveLength(1);
  });
  it('thrown check/run stop with a plain reason, no retry', async () => {
    const a = new FakeAdapter(); a.checkResult = () => { throw new Error('boom'); }; const i = io();
    const r = await new Engine(a, i).run(mk(1));
    expect(r.status).toBe('failed'); expect(a.calls).toEqual(['check:s1', 'stop']); expect(i.speak).toHaveBeenCalled();
    const b = new FakeAdapter(); b.runImpl = () => { throw new Error('x'); };
    const r2 = await new Engine(b, io()).run(mk(2));
    expect(r2.status).toBe('failed'); expect(b.calls).toEqual(['check:s1', 'run:s1', 'stop']);
  });
  it('timeouts stop the run', async () => {
    vi.useFakeTimers();
    const a = new FakeAdapter(); a.runImpl = never; const i = io();
    const p = new Engine(a, i, { check: 100, run: 100, stop: 100 }).run(mk(1));
    await vi.advanceTimersByTimeAsync(150);
    const r = await p;
    expect(r).toMatchObject({ status: 'failed' }); expect(a.calls).toContain('stop');
    expect(i.speak).toHaveBeenCalledWith('This step took too long.');
  });
  it('adapter.stop throwing is announced', async () => {
    const a = new FakeAdapter(); a.stopImpl = () => { throw new Error('x'); }; const i = io();
    await new Engine(a, i).stop();
    expect(i.speak).toHaveBeenCalledWith('I could not confirm the stop. Keep hands out of the reach.');
  });
  it('clamps speed before run', async () => {
    const seen: unknown[] = []; const a = new FakeAdapter(); a.runImpl = () => {};
    const orig = a.run.bind(a); a.run = async (s) => { seen.push(s.params.speed); await orig(s); };
    await new Engine(a, io()).run(mk(1, { speed: 99 }));
    expect(seen).toEqual([MAX_SPEED]);
  });
});

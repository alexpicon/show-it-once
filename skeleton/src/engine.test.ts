import { describe, it, expect, vi } from 'vitest';
import { Engine } from './engine.js';
import { FakeAdapter } from './fake-adapter.js';
import { mk } from './test-helpers.js';

const io = () => ({ speak: vi.fn(), show: vi.fn(), cancelSpeech: vi.fn(), now: () => 7 });

describe('engine', () => {
  it('checks then runs each step, logs, announces Done', async () => {
    const a = new FakeAdapter(); const i = io();
    const r = await new Engine(a, i).run(mk(2));
    expect(a.calls).toEqual(['check:s1', 'run:s1', 'check:s2', 'run:s2']);
    expect(r.status).toBe('done');
    expect(r.log).toEqual([{ stepId: 's1', check: 'ok', at: 7 }, { stepId: 's2', check: 'ok', at: 7 }]);
    expect(i.speak).toHaveBeenCalledWith('Done. Press clock');
  });
  it('failed check: run never called, reason spoken and shown, log written, adapter halted', async () => {
    const a = new FakeAdapter();
    a.checkResult = (s) => (s.id === 's2' ? { ok: false, reason: "The cup isn't on its spot." } : { ok: true });
    const i = io();
    const r = await new Engine(a, i).run(mk(3));
    expect(a.calls).toEqual(['check:s1', 'run:s1', 'check:s2', 'stop']);
    expect(r).toMatchObject({ status: 'failed', reason: "The cup isn't on its spot." });
    expect(r.log[1]).toEqual({ stepId: 's2', check: "The cup isn't on its spot.", at: 7 });
    expect(i.speak).toHaveBeenCalledWith("The cup isn't on its spot.");
    expect(i.show).toHaveBeenCalledWith("The cup isn't on its spot.");
  });
  it('empty skill is done', async () => {
    expect((await new Engine(new FakeAdapter(), io()).run(mk(0))).status).toBe('done');
  });
  it('speaks the adapter error text exactly when run rejects, never a step id', async () => {
    const a = new FakeAdapter(); const i = io();
    a.runImpl = () => { throw new Error('I missed it.'); };
    const r = await new Engine(a, i).run(mk(1));
    expect(r).toMatchObject({ status: 'failed', reason: 'I missed it.' });
    expect(i.speak).toHaveBeenCalledWith('I missed it.');
    expect(i.speak.mock.calls.flat().join(' ')).not.toMatch(/\bs1\b/);
  });
  it('speaks the adapter error text when check rejects, generic line when there is none', async () => {
    const a = new FakeAdapter(); const i = io();
    a.checkResult = () => { throw new Error('I lost the arm connection.'); };
    await new Engine(a, i).run(mk(1));
    expect(i.speak).toHaveBeenCalledWith('I lost the arm connection.');
    const b = new FakeAdapter(); const j = io();
    b.runImpl = () => { throw new Error(''); };
    await new Engine(b, j).run(mk(1));
    expect(j.speak).toHaveBeenCalledWith('This step failed.');
  });
});

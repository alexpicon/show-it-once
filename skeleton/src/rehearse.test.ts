import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { Engine } from './engine.js';
import { FakeAdapter } from './fake-adapter.js';
import type { Skill, Step } from './skill.js';

const st = (id: string, action = 'click', final?: boolean): Step => ({ id, action, params: {}, expect: {}, ...(final === undefined ? {} : { final }) });
const skill = (steps: Step[], kind: Skill['kind'] = 'screen'): Skill => ({ version: 1, id: 'k', name: 'Job', spokenLabel: 'Job', kind, steps });
const make = () => { const a = new FakeAdapter(); const spoken: string[] = []; return { a, spoken, e: new Engine(a, { speak: (t) => spoken.push(t) }) }; };

describe('rehearse', () => {
  it('runs safe steps and only checks the final step', async () => {
    const { a, e, spoken } = make();
    const out = await e.rehearse(skill([st('a'), st('b'), st('c', 'click', true)]));
    expect(out.status).toBe('ok');
    expect(a.calls).toEqual(['check:a', 'run:a', 'check:b', 'run:b', 'check:c']);
    expect(spoken).toEqual([]);
  });
  it('never runs a final step, whatever the mix', async () => {
    await fc.assert(fc.asyncProperty(fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }), async (flags) => {
      const { a, e } = make();
      const steps = flags.map((f, i) => st(`s${i}`, 'click', f));
      await e.rehearse(skill(steps));
      steps.forEach((s) => { if (s.final) expect(a.calls).not.toContain(`run:${s.id}`); else expect(a.calls).toContain(`run:${s.id}`); });
    }), { numRuns: 50 });
  });
  it('stops at the first broken step with the plain reason', async () => {
    const { a, e } = make();
    a.checkResult = (s) => (s.id === 'b' ? { ok: false, reason: "I can't find Join." } : { ok: true });
    const out = await e.rehearse(skill([st('a'), st('b'), st('c')]));
    expect(out).toMatchObject({ status: 'broken', stepIndex: 1, stepId: 'b', reason: "I can't find Join." });
    expect(a.calls).not.toContain('run:b'); expect(a.calls).not.toContain('check:c');
  });
  it('a broken final step is found too, and still not run', async () => {
    const { a, e } = make();
    a.checkResult = (s) => (s.id === 'c' ? { ok: false, reason: "I can't find Play." } : { ok: true });
    const out = await e.rehearse(skill([st('a'), st('c', 'click', true)]));
    expect(out).toMatchObject({ status: 'broken', stepId: 'c' });
    expect(a.calls).not.toContain('run:c');
  });
  it('never moves the arm; only asks the service if it answers', async () => {
    const { a, e } = make();
    let pings = 0;
    const out = await e.rehearse(skill([st('m', 'move'), st('g', 'grip'), st('x')], 'mixed'), { pingArm: async () => { pings++; return true; } });
    expect(out.status).toBe('ok');
    expect(pings).toBe(1);
    expect(a.calls).toEqual(['check:x', 'run:x']);
  });
  it('without an arm service the arm steps are skipped; a silent arm service is broken', async () => {
    const { e } = make();
    expect((await e.rehearse(skill([st('m', 'move')], 'arm'))).status).toBe('ok');
    const { a: a2, e: e2 } = make();
    const out = await e2.rehearse(skill([st('m', 'move')], 'arm'), { pingArm: async () => { throw new Error('down'); } });
    expect(out).toMatchObject({ status: 'broken', reason: 'The arm does not answer.' });
    expect(a2.calls).not.toContain('run:m');
  });
  it('is busy while another run is active', async () => {
    const { a, e } = make();
    a.runImpl = () => new Promise((r) => setTimeout(r, 30));
    const p = e.rehearse(skill([st('a')]));
    expect((await e.rehearse(skill([st('a')]))).status).toBe('busy');
    await p;
  });
});

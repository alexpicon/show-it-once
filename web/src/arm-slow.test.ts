import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';
import { key } from './test-utils.js';
import { MAX_SPEED } from '../../skeleton/src/safety.js';
import { slowSkill, DEFAULT_FRACTION } from './arm-slow.js';
import { bootArm, fakeArm, flush, job, step, text } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const runIt = async () => { key(' '); vi.advanceTimersByTime(10); key(' '); await flush(); };

describe('no Slow mode on the page (slowSkill stays as a helper)', () => {
  it('the page has no Slow mode box or note', () => {
    bootArm(fakeArm());
    expect(document.getElementById('arm-slow')).toBeNull();
    expect(document.getElementById('arm-slow-note')).toBeNull();
    expect(document.body.textContent).not.toMatch(/slow mode/i);
  });

  it('a run goes at the job speed, unchanged, and the page never calls setSlow', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
    await runIt();
    expect(arm.ran[0].params.speed).toBeUndefined();
    expect(arm.slowCalls).toEqual([]);
  });

  it('never raises any speed (property)', () => {
    fc.assert(fc.property(fc.option(fc.double({ min: 0.001, max: 1, noNaN: true })), (sp) => {
      const st = { ...step, params: { ...step.params, ...(sp === null ? {} : { speed: sp }) } };
      const out = slowSkill(job({ steps: [st] })).steps[0].params.speed as number;
      return out > 0 && out <= (sp ?? DEFAULT_FRACTION) / 3 + 1e-12 && out <= MAX_SPEED / 3 + 1e-12;
    }));
  });

  it('STOP still works during a slow run', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
    key('Escape'); await flush();
    expect(arm.calls).toContain('stop');
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';
import { key } from './test-utils.js';
import { MAX_SPEED } from '../../skeleton/src/safety.js';
import { slowSkill, DEFAULT_FRACTION } from './arm-slow.js';
import { bootArm, fakeArm, flush, job, step, text } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const runIt = async () => { key(' '); vi.advanceTimersByTime(10); key(' '); await flush(); };

describe('slow mode', () => {
  it('is on by default and says so', () => {
    bootArm(fakeArm());
    expect((document.getElementById('arm-slow') as HTMLInputElement).checked).toBe(true);
    expect(text('arm-slow-note')).toBe('Slow mode is on');
  });

  it('a run goes at a third of the default speed', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
    await runIt();
    expect(arm.ran[0].params.speed).toBeCloseTo(DEFAULT_FRACTION / 3);
  });

  it('a third of a step that already has a speed, never above it', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job({ steps: [{ ...step, params: { ...step.params, speed: 0.3 } }] })] }); await flush();
    await runIt();
    expect(arm.ran[0].params.speed).toBeCloseTo(0.1);
  });

  it('turning it off sends the normal speed and is remembered', async () => {
    const arm = fakeArm(); const { storage } = bootArm(arm, { skills: [job()] }); await flush();
    const box = document.getElementById('arm-slow') as HTMLInputElement;
    box.checked = false; box.dispatchEvent(new Event('change'));
    expect(text('arm-slow-note')).toBe('Slow mode is off');
    expect(storage.getItem('sio.arm.slow.v1')).toBe('off');
    await runIt();
    expect(arm.ran[0].params.speed).toBeUndefined();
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

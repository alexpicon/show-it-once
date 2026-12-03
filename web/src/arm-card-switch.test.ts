import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { key } from './test-utils.js';
import { AFTER, bootArm, fakeArm, flush, job } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const card = () => document.getElementById('arm-card')!;
const lit = () => [...card().querySelectorAll('button.sio-highlight')].map((b) => b.textContent);
const live = () => document.querySelector('.sio-live')!.textContent;
const failed = async () => {
  const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: "The drop-off spot doesn't look right." };
  const kit = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
  key(' '); vi.advanceTimersByTime(10); key(' '); await flush();   // run the job with the switch only
  return { arm, ...kit };
};

describe("the didn't-finish card works with one switch", () => {
  it('lights its choices in turn, speaks each label and announces it', async () => {
    const { spoken } = await failed();
    expect(card().hidden).toBe(false);
    expect(lit()).toEqual(['Try again']);
    expect(spoken).toContain('Try again');
    expect(live()).toBe('Try again, choice 1 of 3');
    vi.advanceTimersByTime(1000);
    expect(lit()).toEqual(['Tell my helper']); expect(spoken).toContain('Tell my helper');
    vi.advanceTimersByTime(1000);
    expect(lit()).toEqual(['Stop']);
    vi.advanceTimersByTime(1000);
    expect(lit()).toEqual(['Try again']);  // and round again
  });

  it('Space picks Try again, the card closes and the menu scanner resumes after the run', async () => {
    const { arm, spoken } = await failed();
    arm.proofAnswer = { skipped: false, ok: true };
    key(' '); await flush();
    expect(arm.ran.map((r: any) => r.id)).toEqual(['s1', 'back-to-start', 's1']);
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
    expect(lit()).toEqual([]);
    key(' '); // the menu scanner is back: Space lights the first job
    expect(document.querySelector('#sio-list .sio-highlight')).not.toBeNull();
    expect(spoken.filter((t) => t === 'Press clock').length).toBeGreaterThan(1);
  });

  it('Space on Stop sends STOP and closes the card', async () => {
    const { arm } = await failed();
    vi.advanceTimersByTime(2000); expect(lit()).toEqual(['Stop']);
    arm.calls.length = 0;
    key(' '); await flush();
    expect(card().hidden).toBe(true);
    expect(arm.calls).toContain('stop');
  });

  it('Space on Tell my helper keeps the card open and keeps scanning', async () => {
    const { spoken } = await failed();
    vi.advanceTimersByTime(1000); key(' '); await flush();
    expect(spoken.join('|')).toContain("I couldn't tell your helper");
    expect(card().hidden).toBe(false);
    expect(lit()).toEqual(['Try again']);
  });

  it('Escape is STOP from the card, and the menu scanner works again', async () => {
    const { arm } = await failed();
    arm.calls.length = 0;
    key('Escape'); await flush();
    expect(arm.calls).toContain('stop');
    expect(lit()).toEqual([]);
    key(' ');
    expect(document.querySelector('#sio-list .sio-highlight')).not.toBeNull();
  });

  it('the menu does not start scanning behind the card', async () => {
    const { arm } = await failed();
    expect(document.querySelector('#sio-list .sio-highlight')).toBeNull();
    key(' '); await flush();
    expect(arm.ran.filter((r: any) => r.id === 'back-to-start').length).toBe(1); // Space picked Try again, not the menu
  });
});

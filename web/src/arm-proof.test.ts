import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { key } from './test-utils.js';
import { AFTER, bootArm, click, fakeArm, flush, job, text } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const runIt = async () => { key(' '); vi.advanceTimersByTime(10); key(' '); await flush(); };
const card = () => document.getElementById('arm-card')!;

describe('proof it worked', () => {
  it('teaching saves the after picture on the job', async () => {
    const arm = fakeArm(); arm.after = AFTER;
    const { storage } = bootArm(arm); await flush();
    click('arm-teach'); await flush(); click('arm-teach'); await flush();
    (document.getElementById('arm-name') as HTMLInputElement).value = 'Press clock'; click('arm-save');
    expect(JSON.parse(storage.getItem('sio.arm.live.v1')!)[0].after).toEqual(AFTER);
  });

  it('proof passes: done card with the green check line, shown and spoken', async () => {
    const arm = fakeArm(); const { spoken } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt();
    expect(arm.proofCalls).toEqual([AFTER]);
    expect(card().hidden).toBe(false);
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
    expect(card().querySelector('.card-check')!.textContent).toBe('✓ I checked: the drop-off spot looks like when you taught it.');
    expect(text('status')).toBe('Done: Press clock. I checked: the drop-off spot looks like when you taught it.');
    expect(spoken).toContain('I checked: the drop-off spot looks like when you taught it.');
    (card().querySelector('button.close') as HTMLElement).click();
    expect(card().hidden).toBe(true);
  });

  it('the done card closes by itself after 15 seconds', async () => {
    bootArm(fakeArm(), { skills: [job({ after: AFTER })] }); await flush();
    await runIt(); vi.advanceTimersByTime(15001);
    expect(card().hidden).toBe(true);
  });

  it('proof fails: says the job did not finish and offers Try again, Tell my helper, Stop', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: "The drop-off spot doesn't look right." };
    const { spoken } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt();
    expect(spoken).toContain("Press clock didn't finish. The drop-off spot doesn't look right.");
    expect([...card().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Try again', 'Tell my helper', 'Stop']);
    expect(card().textContent).not.toContain('Done');
  });

  it('Try again goes slowly back to the start pose first, then the job checks itself; it never grabs blindly', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: "The drop-off spot doesn't look right." };
    bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt(); arm.calls.length = 0; arm.ran.length = 0;
    arm.checkOk = false; // the cup is no longer on its start spot
    (card().querySelectorAll('button')[0] as HTMLElement).click(); await flush();
    expect(arm.ran.map((r: any) => r.id)).toEqual(['back-to-start']);
    expect(arm.ran[0].params.path).toEqual([[0, 0, 0, 0, 0]]);
    expect(arm.ran[0].params.speed).toBeLessThan(0.34);
    expect(arm.calls.filter((c: string) => c === 'run').length).toBe(1);   // the job itself never ran
    expect(arm.calls).toContain('stop');
  });

  it('Try again with the cup back on its spot runs the job and checks proof again', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: 'x' };
    bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt(); arm.proofAnswer = { skipped: false, ok: true };
    (card().querySelectorAll('button')[0] as HTMLElement).click(); await flush();
    expect(arm.ran.map((r: any) => r.id)).toEqual(['s1', 'back-to-start', 's1']);
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
  });

  it('Stop on the card sends STOP to the arm; Tell my helper never claims it sent when it did not', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: 'x' };
    const { spoken } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt();
    (card().querySelectorAll('button')[1] as HTMLElement).click(); await flush();
    expect(spoken.join('|')).toContain("I couldn't tell your helper");
    arm.calls.length = 0;
    (card().querySelectorAll('button')[2] as HTMLElement).click(); await flush();
    expect(arm.calls).toContain('stop'); expect(card().hidden).toBe(true);
  });

  it('no drop-off spot set: proof says nothing at all', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: true };
    const { spoken } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt();
    expect(card().textContent).not.toMatch(/checked|drop-off/i);
    expect(spoken.join('|')).not.toMatch(/drop-off|I checked/);
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
  });

  it('an old job without an after picture never asks for proof', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
    await runIt();
    expect(arm.calls).not.toContain('proof');
    expect(card().textContent).not.toMatch(/checked|drop-off/i);
  });

  it('a camera that cannot see the drop-off spot is said plainly, not as a failed job', async () => {
    const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, unseen: true, reason: "I can't see the camera." };
    bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await runIt();
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
    expect(card().textContent).toContain("I couldn't check the drop-off spot. I can't see the camera.");
    expect(card().querySelector('.card-check')).toBeNull();
  });
});

describe('presses, the arm version', () => {
  it('the done card says 1 press instead of asking someone and never a made-up by-hand number', async () => {
    const arm = fakeArm(); const { spoken, storage } = bootArm(arm, { skills: [job()] }); await flush();
    await runIt();
    const c = card();
    expect(c.querySelector('.card-big b')!.textContent).toBe('1');
    expect(c.textContent).toContain('instead of asking someone');
    expect(c.textContent).not.toMatch(/by hand|about \d/i);
    expect(c.textContent!.replace('1', '').match(/\d/g)).toBeNull();
    expect(spoken).toContain('1 press instead of asking someone.');
    expect(storage.getItem('sio.arm.live.v1')).not.toContain('byHand');
  });

  it('a taught arm job never gets a byHand number', async () => {
    const arm = fakeArm(); const { storage } = bootArm(arm); await flush();
    click('arm-teach'); await flush(); click('arm-teach'); await flush();
    (document.getElementById('arm-name') as HTMLInputElement).value = 'Press clock'; click('arm-save');
    expect(JSON.parse(storage.getItem('sio.arm.live.v1')!)[0].byHand).toBeUndefined();
  });
});

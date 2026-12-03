import { describe, it, expect } from 'vitest';
import { bootArm, click, fakeArm, flush } from './arm-test-kit.js';

describe('Slow mode is shared with the service (task 5)', () => {
  it('the page tells the adapter at start and on every change', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    expect(arm.slowCalls).toEqual([true]);
    const box = document.getElementById('arm-slow') as HTMLInputElement;
    box.checked = false; box.dispatchEvent(new Event('change'));
    expect(arm.slowCalls).toEqual([true, false]);
  });
});

describe('STOP that cannot be confirmed is shown and spoken (task 9)', () => {
  it('shows and speaks the service sentence', async () => {
    const arm = fakeArm(); const { spoken } = bootArm(arm); await flush();
    arm.stopFailedCb!("I couldn't confirm the arm stopped. Switch off the power.");
    expect(document.getElementById('status')!.textContent).toBe("I couldn't confirm the arm stopped. Switch off the power.");
    expect(spoken).toContain("I couldn't confirm the arm stopped. Switch off the power.");
  });
});

describe('a missing after picture keeps the job and says so (task 10c)', () => {
  it('speaks and shows the note', async () => {
    const arm = fakeArm(); arm.note = "I saved the job, but I couldn't take the after picture.";
    const { spoken } = bootArm(arm); await flush();
    click('arm-teach'); await flush(); click('arm-teach'); await flush();
    expect(document.getElementById('status')!.textContent).toContain("I saved the job, but I couldn't take the after picture.");
    expect(spoken.join(' ')).toContain("I couldn't take the after picture.");
    expect(arm.calls).toContain('record');
  });
});

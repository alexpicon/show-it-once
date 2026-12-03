import { describe, it, expect, vi } from 'vitest';
import { key } from './test-utils.js';
import { AFTER, bootArm, click, fakeArm, flush, job } from './arm-test-kit.js';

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

describe('Try again gives feedback while the arm moves back (task 12)', () => {
  it('shows and speaks the line and clears the old failure text', async () => {
    vi.useFakeTimers();
    try {
      const arm = fakeArm(); arm.proofAnswer = { skipped: false, ok: false, reason: "The drop-off spot doesn't look right." };
      const { spoken } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
      key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
      expect(document.getElementById('status')!.textContent).toContain("didn't finish");
      let release!: () => void;
      arm.run = async () => { await new Promise<void>((r) => (release = r)); };
      (document.querySelector('#arm-card button') as HTMLElement).click(); await flush();
      expect(document.getElementById('status')!.textContent).toBe('Moving back to the start, slowly.');
      expect(spoken).toContain('Moving back to the start, slowly.');
      expect(document.getElementById('arm-card')!.textContent).not.toContain("didn't finish");
      release(); await flush();
    } finally { vi.useRealTimers(); }
  });
});

describe('plain words in the log (task 13)', () => {
  it('says what was checked, not "Check passed (OK)"', async () => {
    vi.useFakeTimers();
    try {
      const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
      key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
      const log = document.getElementById('log')!.textContent!;
      expect(log).toBe('Checked: the move');
      expect(log).not.toMatch(/OK|STOPPED/);
    } finally { vi.useRealTimers(); }
  });
  it('a failed check says where it stopped and why', async () => {
    vi.useFakeTimers();
    try {
      const arm = fakeArm(); arm.checkOk = false; bootArm(arm, { skills: [job()] }); await flush();
      key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
      expect(document.getElementById('log')!.textContent).toBe("Stopped before the move. The object isn't on its spot.");
    } finally { vi.useRealTimers(); }
  });
});

describe('Slow mode box and camera messages (task 15)', () => {
  it('the Slow mode checkbox is a 48 px target', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/#arm-slow\s*\{[^}]*width:\s*48px[^}]*height:\s*48px/);
    expect(css).toMatch(/#arm-slowbox label\.inline\s*\{[^}]*min-height:\s*48px/);
  });
  it('a camera message appears in one live region only', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush();
    arm.picture = async () => { throw new Error("I can't see the camera."); };
    click('cam-new'); await flush();
    expect(document.getElementById('cam-status')!.textContent).toBe("I can't see the camera.");
    expect(document.getElementById('cam-status')!.getAttribute('role')).toBe('status');
    expect(document.querySelector('.sio-live')!.textContent).not.toContain('camera');
  });
});

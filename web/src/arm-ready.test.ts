import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { key } from './test-utils.js';
import { bootArm, click, fakeArm, flush, job, text } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 0, 5, 6, 59, 30) }));
afterEach(() => vi.useRealTimers());

describe('is the arm OK', () => {
  it('checks when the page connects and shows the lines on the button', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    expect(arm.calls).toContain('ready');
    expect(text('arm-check-status')).toBe('Checked today 6:59 · Ready');
    click('arm-check-btn'); await flush();
    expect(text('arm-check-lines')).toContain('The camera works.');
  });

  it('never moves: a check sends no run, check or stop', async () => {
    const arm = fakeArm(); bootArm(arm); await flush(); click('arm-check-btn'); await flush();
    expect(arm.calls.filter((c: string) => c !== 'ready' && c !== 'picture')).toEqual([]);
  });

  it('runs the morning check by itself at 7:00 and shows Ready', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    arm.calls.length = 0;
    vi.advanceTimersByTime(31_000); await flush();
    const calls = arm.calls.filter((c: string) => c !== 'picture');   // the quiet 2 s check may add one more read
    expect(calls.length).toBeGreaterThan(0); expect(calls.every((c: string) => c === 'ready')).toBe(true);
    expect(text('arm-check-status')).toBe('Checked today 7:00 · Ready');
  });

  it('shows Not ready since 7:00 with the reason, and the morning time is saved', async () => {
    const arm = fakeArm(); const { storage } = bootArm(arm); await flush();
    arm.readyAnswer = { ok: false, lines: ['x'], summary: "Not ready: The medicine bottle isn't on its spot.", jobs: [] };
    vi.advanceTimersByTime(31_000); await flush();
    expect(text('arm-check-status')).toBe("Not ready since today 7:00 · The medicine bottle isn't on its spot.");
    const input = document.getElementById('arm-morning') as HTMLInputElement;
    expect(input.value).toBe('07:00');
    input.value = '08:30'; input.dispatchEvent(new Event('change'));
    expect(storage.getItem('sio.arm.morning.v1')).toBe('"08:30"');
  });

  it('a job whose check fails is tagged and picking it does not move; the helper is told when a topic is set', async () => {
    const arm = fakeArm();
    arm.readyAnswer = { ok: true, lines: [], summary: 'Ready', jobs: [{ id: 'j1', ok: false, reason: "The medicine bottle isn't on its spot." }] };
    const fetch = vi.fn(async () => ({ ok: true }));
    const { spoken, storage } = bootArm(arm, { skills: [job()], fetch });
    storage.setItem('sio.arm.helper.v1', 'my-topic');
    await flush();
    expect(document.querySelector('.row-tag')!.textContent).toBe('Needs a fix');
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(spoken).toContain("Can't run Press clock. The medicine bottle isn't on its spot.");
    expect(spoken).toContain('I told your helper.');
    expect(arm.calls).not.toContain('check'); expect(arm.calls).not.toContain('run');
    expect(fetch).toHaveBeenCalledWith('https://ntfy.sh/my-topic', expect.objectContaining({ method: 'POST', body: "Press clock: The medicine bottle isn't on its spot." }));
  });

  it('without a helper topic it does not claim it told anyone', async () => {
    const arm = fakeArm();
    arm.readyAnswer = { ok: true, lines: [], summary: 'Ready', jobs: [{ id: 'j1', ok: false, reason: 'x' }] };
    const { spoken } = bootArm(arm, { skills: [job()] }); await flush();
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(spoken.join('|')).toContain("Can't run Press clock. x");
    expect(spoken.join('|')).not.toMatch(/helper/);
    expect(arm.calls).not.toContain('run');
  });

  it('STOP still reaches the arm after a check', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    key('Escape'); await flush();
    expect(arm.calls).toContain('stop');
  });
});

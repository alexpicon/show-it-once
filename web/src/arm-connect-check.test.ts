import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { bootArm, fakeArm, flush, text } from './arm-test-kit.js';
import { memStorage } from './test-utils.js';
import { CHECK_KEY } from './arm-morning.js';

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 0, 5, 12, 0, 0) }));
afterEach(() => vi.useRealTimers());

describe('check when the page connects', () => {
  it('an old "Not ready since yesterday" line is replaced at once, then by the new answer', async () => {
    const arm = fakeArm(); let answer!: () => void;
    arm.ready = async () => { arm.calls.push('ready'); await new Promise<void>((r) => { answer = r; }); return arm.readyAnswer; };
    const storage = memStorage();
    const t = new Date(2026, 0, 4, 7, 0).getTime();
    storage.setItem(CHECK_KEY, JSON.stringify({ at: t, ok: false, reason: "The medicine bottle isn't on its spot.", since: t }));
    bootArm(arm, { storage });
    expect(arm.calls).toContain('ready');
    expect(text('arm-check-status')).toBe('Checking the arm…');
    expect(text('hero-state')).toBe('Checking the arm…');
    answer(); await flush();
    expect(text('arm-check-status')).toBe('Checked today 12:00 · Ready');
    expect(text('hero-state')).toBe('Ready · the medicine bottle is on its spot');
  });
});

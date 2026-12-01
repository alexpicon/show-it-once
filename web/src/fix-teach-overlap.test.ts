import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;

describe('teaching and jobs do not overlap', () => {
  it('picking a job while teaching says to finish first and does not run', async () => {
    const { app } = boot();
    $('teach-start').click();
    expect(app.frame.isTeaching).toBe(true);
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect($('status').textContent).toBe('Finish or cancel teaching first.');
    expect(app.busy).toBe(false);
    expect($('log').textContent).not.toMatch(/check passed/);
    expect(app.frame.isTeaching).toBe(true);
  });
  it('Start teaching while a job runs says to wait and does not start teaching', async () => {
    const { app } = boot();
    const p = app.run(DEMO_SCREEN_SKILLS[0]);
    expect(app.busy).toBe(true);
    ($('teach-start') as HTMLButtonElement).click();
    expect($('status').textContent).toBe('Wait for the job to finish.');
    expect(app.frame.isTeaching).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    await p;
    $('teach-start').click();
    expect(app.frame.isTeaching).toBe(true);
  });
});

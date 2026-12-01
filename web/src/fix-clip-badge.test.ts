import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { ARM_SKILLS } from './skills/demo-skills.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;

describe('arm clip badge', () => {
  it('says both Recording, not live and Placeholder clip while the clip plays', async () => {
    const { app } = boot();
    const p = app.run(ARM_SKILLS[0]);
    await vi.advanceTimersByTimeAsync(10);
    expect($('clip-view').hidden).toBe(false);
    expect($('clip-label').textContent).toMatch(/Recording, not live/);
    expect($('clip-label').textContent).toMatch(/Placeholder clip/);
    await vi.advanceTimersByTimeAsync(8000);
    await p;
  });
});

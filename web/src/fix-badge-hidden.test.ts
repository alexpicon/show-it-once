import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('hidden badge', () => {
  it('css lets [hidden] win over .badge display', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  });
  it('the log badge is hidden and empty for a screen job', async () => {
    const { app } = boot();
    const p = app.run(DEMO_SCREEN_SKILLS[0]);
    await vi.advanceTimersByTimeAsync(3000);
    await p;
    const badge = document.querySelector('#log .badge') as HTMLElement;
    expect(badge.hidden).toBe(true);
    expect(badge.textContent).toBe('');
  });
});

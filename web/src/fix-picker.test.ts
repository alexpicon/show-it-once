import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());

describe('demo page picker', () => {
  it('lives in Teach a job; the page area shows only the page', () => {
    boot();
    const sel = document.getElementById('demo-page') as HTMLSelectElement;
    expect(document.getElementById('teach-section')!.contains(sel)).toBe(true);
    expect(document.getElementById('demo')!.querySelector('select, label')).toBeNull();
    expect(document.querySelector('label[for="demo-page"]')!.textContent).toBe('Demo page');
  });
  it('still switches the page', async () => {
    const { app } = boot();
    const sel = document.getElementById('demo-page') as HTMLSelectElement;
    sel.value = 'music';
    sel.dispatchEvent(new Event('change'));
    await vi.advanceTimersByTimeAsync(0);
    expect(app.frame.page).toBe('music');
  });
});

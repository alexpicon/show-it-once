import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { ARM_SKILLS } from './skills/demo-skills.js';
import { CALL_FOR_HELP } from './mixed.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const clock = ARM_SKILLS.find((s) => s.id === 'demo-arm-press-clock')!;

describe('arm jobs in the same spot', () => {
  it('the clip is hidden at first and the clip view sits in the same column as the page', () => {
    boot();
    expect($('clip-view').hidden).toBe(true);
    expect($('demo').hidden).toBe(false);
    expect($('clip-view').parentElement).toBe($('demo').parentElement);
  });
  it('shows the clip with the badge during an arm job, then the page again', async () => {
    const { app } = boot();
    const seen: boolean[] = [];
    const p = app.run(clock);
    await vi.advanceTimersByTimeAsync(10);
    seen.push($('clip-view').hidden, $('demo').hidden);
    expect(seen).toEqual([false, true]);
    expect($('clip-label').textContent).toMatch(/clip/i);
    expect($('log').textContent).toMatch(/Recording, not live/);
    await vi.advanceTimersByTimeAsync(5000);
    await p;
    expect($('clip-view').hidden).toBe(true);
    expect($('demo').hidden).toBe(false);
  });
  it('Call for help runs the screen steps on the page, then shows the clip, then the page again', async () => {
    const { app } = boot();
    const seen: string[] = [];
    new MutationObserver(() => { const v = $('clip-view').hidden ? 'page' : 'clip'; if (seen[seen.length - 1] !== v) seen.push(v); }).observe($('clip-view'), { attributes: true });
    const p = app.run(CALL_FOR_HELP);
    await vi.advanceTimersByTimeAsync(5000);
    await p;
    await Promise.resolve();
    expect(seen).toEqual(['page', 'clip', 'page']);
    expect(($('demo-iframe') as HTMLIFrameElement).contentDocument!.getElementById('status')!.textContent).toBe('Joined call with Mom.');
    expect($('demo').hidden).toBe(false);
  });
  it('STOP during an arm job brings the page back', async () => {
    const { app } = boot();
    const p = app.run(clock);
    await vi.advanceTimersByTimeAsync(10);
    expect($('clip-view').hidden).toBe(false);
    ($('sio-stop') as HTMLButtonElement).click();
    await vi.advanceTimersByTimeAsync(10);
    await p;
    expect($('clip-view').hidden).toBe(true);
  });
});

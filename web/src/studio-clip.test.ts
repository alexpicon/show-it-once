import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { ARM_SKILLS, ARM_LOGS } from './skills/demo-skills.js';
import { clockLength } from './clip-card.js';

const $ = (id: string) => document.getElementById(id)!;
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());

describe('arm clip card', () => {
  it('has the silhouette, a round play button, the length and the honest line', () => {
    boot();
    const c = $('clip-card');
    expect(c.querySelector('h2')!.textContent).toBe('Arm clip');
    expect(c.querySelector('svg.arm-art')).not.toBeNull();
    expect(($('clip-play') as HTMLButtonElement).getAttribute('aria-label')).toBe('Play the arm recording');
    const end = Math.max(...ARM_LOGS['demo-arm-press-clock'].steps.map((s) => s.clipEnd));
    expect($('clip-length').textContent).toBe(clockLength(end));
    expect(c.textContent).toContain('Recording, not live.');
  });
  it('length follows the last arm job', async () => {
    const { app } = boot();
    const p = app.run(ARM_SKILLS[2]);
    await vi.runAllTimersAsync();
    await p;
    const end = Math.max(...ARM_LOGS['demo-arm-hand-pen'].steps.map((s) => s.clipEnd));
    expect($('clip-length').textContent).toBe(clockLength(end));
  });
  it('play takes over the page area and gives it back; Escape also gives it back', async () => {
    boot();
    $('clip-play').click();
    expect($('clip-view').hidden).toBe(false);
    expect($('demo').hidden).toBe(true);
    await vi.runAllTimersAsync();
    expect($('clip-view').hidden).toBe(true);
    expect($('demo').hidden).toBe(false);
    $('clip-play').click();
    $('sio-stop').click();
    await vi.runAllTimersAsync();
    expect($('clip-view').hidden).toBe(true);
  });
  it('the clip still takes over the page during an arm step', async () => {
    const { app } = boot();
    const p = app.run(ARM_SKILLS[1]);
    await vi.advanceTimersByTimeAsync(0);
    expect($('clip-view').hidden).toBe(false);
    await vi.runAllTimersAsync();
    await p;
    expect($('clip-view').hidden).toBe(true);
  });
});

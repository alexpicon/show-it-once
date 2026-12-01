import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { CALL_FOR_HELP } from './mixed.js';
import { validateSkill } from '../../skeleton/src/skill.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const frameDoc = () => (document.getElementById('demo-iframe') as HTMLIFrameElement).contentDocument!;
const log = () => document.getElementById('log')!.textContent!;

describe('Call for help (mixed job)', () => {
  it('is a valid mixed skill and is on the menu', () => {
    boot();
    expect(validateSkill(CALL_FOR_HELP).ok).toBe(true);
    expect(document.getElementById('menu')!.textContent).toMatch(/Call for help/);
  });
  it('runs the arm step then both screen steps, with one log', async () => {
    const { app, spoken } = boot();
    const p = app.run(CALL_FOR_HELP);
    await vi.advanceTimersByTimeAsync(2500);
    await p;
    expect(frameDoc().getElementById('status')!.textContent).toBe('Joined call with Mom.');
    expect(spoken.at(-1)).toBe('Done. Call for help');
    expect(document.querySelectorAll('#log').length).toBe(1);
    expect(log()).toMatch(/Press the big call button[\s\S]*Call Mom[\s\S]*Join/);
  });
  it('stops the whole job and says why when the screen check fails', async () => {
    const { app, spoken } = boot();
    const sel = document.getElementById('hide-target') as HTMLSelectElement;
    sel.value = 'Join';
    document.getElementById('hide-btn')!.click();
    const p = app.run(CALL_FOR_HELP);
    await vi.advanceTimersByTimeAsync(2500);
    await p;
    expect(spoken).toContain("I can't find Join.");
    expect(log()).toMatch(/I can't find Join./);
    expect(frameDoc().getElementById('status')!.textContent).not.toBe('Joined call with Mom.');
  });
});

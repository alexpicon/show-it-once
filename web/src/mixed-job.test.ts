import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { CALL_FOR_HELP } from './mixed.js';
import { Engine } from '../../skeleton/src/engine.js';
import { RoutingAdapter } from '../../skeleton/src/routing-adapter.js';
import { FakeAdapter } from '../../skeleton/src/fake-adapter.js';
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
  it('runs both screen steps then the arm step, with one log', async () => {
    const { app, spoken } = boot();
    const p = app.run(CALL_FOR_HELP);
    await vi.advanceTimersByTimeAsync(2500);
    await p;
    expect(frameDoc().getElementById('status')!.textContent).toBe('Joined call with Mom.');
    expect(spoken.at(-1)).toBe('Done. Call for help');
    expect(document.querySelectorAll('#log').length).toBe(1);
    expect(log()).toMatch(/Call Mom[\s\S]*Join[\s\S]*Press the big call button/);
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
  it('with Join hidden the arm adapter never gets a run call', async () => {
    const { app } = boot();
    const sel = document.getElementById('hide-target') as HTMLSelectElement;
    sel.value = 'Join';
    document.getElementById('hide-btn')!.click();
    const arm = new FakeAdapter();
    const spoken: string[] = [];
    const out = await new Engine(new RoutingAdapter({ arm, screen: app.frame.adapter }), { speak: (t) => void spoken.push(t) }).run(CALL_FOR_HELP);
    await vi.advanceTimersByTimeAsync(2500);
    expect(out.status).toBe('failed');
    expect(arm.calls.some((c) => c.startsWith('run'))).toBe(false);
    expect(spoken).toContain("I can't find Join.");
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { LogView, lookedFor } from './log-view.js';
import { DEMO_SCREEN_SKILLS, ARM_SKILLS } from './skills/demo-skills.js';

const css = readFileSync('src/styles.css', 'utf8');
const $ = (id: string) => document.getElementById(id)!;
const rows = () => [...document.querySelectorAll('#log li')] as HTMLElement[];

describe('checks timeline', () => {
  it('says what each step looked for in plain words', () => {
    expect(lookedFor(DEMO_SCREEN_SKILLS[0].steps[1])).toBe("Looked for the 'Join' button");
  });
  it('a passed run shows filled dots, labels, looked-for text and seconds', async () => {
    const { app } = boot();
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(rows().map((r) => r.dataset.state)).toEqual(['passed', 'passed']);
    expect(rows()[1].querySelector('.tl-label')!.textContent).toBe('Pressed Join');
    expect(rows()[1].querySelector('.tl-looked')!.textContent).toBe("Looked for the 'Join' button");
    expect(rows()[0].querySelector('.tl-secs')!.textContent).toMatch(/^(\d+\.\d|under 0\.1) s$/);
    expect($('log-title').textContent).toBe('Checks · Start a video call with Mom');
  });
  it('a failed check shows a red dot and the spoken reason, and later steps stay unreached', async () => {
    const { app, spoken } = boot();
    app.frame.hide('Join');
    await app.run(DEMO_SCREEN_SKILLS[0]);
    const r = rows();
    expect(r[0].dataset.state).toBe('passed');
    expect(r[1].dataset.state).toBe('failed');
    const reason = r[1].querySelector('.tl-reason')!.textContent!;
    expect(reason.length).toBeGreaterThan(5);
    expect(spoken.join(' ')).toContain(reason);
  });
  it('is the only log, and an arm recording failure shows too', async () => {
    const { app } = boot();
    expect(document.querySelectorAll('[role="log"]').length).toBe(1);
    await app.run(ARM_SKILLS[0]);
    expect(rows().some((r) => r.dataset.state === 'failed')).toBe(true);
    expect(rows().filter((r) => r.dataset.state === 'pending')).toHaveLength(0);
  });
  it('unreached steps settle as stopped, not passed', () => {
    document.body.innerHTML = '<section id="r"></section>';
    const v = new LogView($('r'));
    v.begin('a');
    v.settle();
    expect(document.querySelector('li')!.dataset.state).toBe('stopped');
  });
  it('css: ring when pending, filled green when passed, red when failed, tabular seconds', () => {
    expect(css).toMatch(/\.tl-dot\s*\{[^}]*background: var\(--page\)/);
    expect(css).toMatch(/passed"\] \.tl-dot\s*\{[^}]*var\(--green\)/);
    expect(css).toMatch(/failed"\] \.tl-dot\s*\{[^}]*var\(--stop\)/);
    expect(css).toMatch(/\.tl-secs/);
  });
});

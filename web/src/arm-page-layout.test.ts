import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const html = readFileSync('arm.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const $ = (id: string) => document.getElementById(id)!;
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.#]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
document.documentElement.innerHTML = html;

describe('arm page layout', () => {
  it('hero subtitle is the short sentence', () => {
    expect(html).toContain('<p>A helper teaches the arm to bring the medicine bottle to the tray. The person runs it with a single switch, and the camera checks it worked.</p>');
  });

  it('left column: hero, result slot, then Teach and Checks side by side', () => {
    const left = document.querySelector('.arm-left')!;
    expect([...left.children].map((c) => c.id || c.className)).toEqual(['hero', 'arm-slot', 'two', 'log']);
    expect([...left.querySelector('.two')!.children].map((c) => c.id)).toEqual(['teach', 'arm-check']);
    expect($('arm-check-btn').textContent).toBe('Check now');
    expect($('cam-open').textContent).toBe('Mark the spots');
  });
  it('right column: Jobs, Press Space hint, collapsed Settings', () => {
    const side = document.querySelector('aside.jobs-panel')!;
    expect([...side.children].map((c) => c.id || c.className)).toEqual(['menu', 'press', 'arm-settings']);
    expect(($('arm-settings') as HTMLDetailsElement).open).toBe(false);
    expect(side.querySelector('.press')!.textContent).toMatch(/Space/);
  });
  it('stacks to one column on narrow screens', () => {
    expect(css).toMatch(/@media \(max-width: 900px\)\s*\{[^@]*\.arm-grid \{ grid-template-columns: minmax\(0, 1fr\)/);
  });
  it('the big pieces have fixed sizes', () => {
    expect(rule('.hero')).toMatch(/height: 400px/);
    expect(rule('.proof-slot')).toMatch(/height: 176px/);
    expect(rule('.proof')).toMatch(/height: 176px/);
    for (const c of ['.msg', '.hint', '.check-status']) expect(rule(c)).toMatch(/(?<!-)height: \d/);
    expect(rule('.cam-stage')).toMatch(/aspect-ratio/);
  });
  it('the top bar is sticky and above the hero and the camera dialog', () => {
    const z = (sel: string) => Number(rule(sel).match(/z-index: (\d+)/)?.[1]);
    expect(rule('.topbar')).toMatch(/position: sticky/);
    expect(z('.topbar')).toBeGreaterThan(z('.hero'));
    expect(z('.topbar')).toBeGreaterThan(z('.cam-dialog'));
    expect(rule('.hero')).toMatch(/isolation: isolate/);
  });
});

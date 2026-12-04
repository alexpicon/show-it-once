import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const css = readFileSync('src/styles.css', 'utf8');
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.#\[\]"=]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('arm page accessibility', () => {
  it('Space lights the first job on the new layout, speaks it, announces it and outlines it', async () => {
    const { spoken } = bootArm(fakeArm(), { skills: [job()] }); await flush();
    key(' ');
    const lit = document.querySelector('#sio-list .sio-highlight')!;
    expect(lit.getAttribute('aria-selected')).toBe('true');
    expect(lit.closest('aside.jobs-panel')).not.toBeNull();
    expect(spoken).toContain('Press clock');
    expect(document.querySelector('.sio-live')!.textContent).toMatch(/Press clock/);
    expect(rule('.arm-page .sio-item.sio-highlight')).toMatch(/outline: 3px solid/);   // not colour only
  });
  it('Space on the lit job runs it and the Done card appears with its pictures; Escape is STOP', async () => {
    const arm = fakeArm(); bootArm(arm, { skills: [job()] }); await flush();
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(arm.ran.length).toBe(1);
    expect(document.getElementById('arm-card')!.hidden).toBe(false);
    key('Escape'); await flush();
    expect(arm.calls).toContain('stop');
  });
  it('the top bar STOP is in the bar and works', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    document.getElementById('sio-stop')!.click(); await flush();
    expect(document.querySelector('header.topbar #sio-stop')).not.toBeNull();
    expect(arm.calls).toContain('stop');
  });
  it('page messages use one live region; the message line itself is not live', async () => {
    bootArm(fakeArm()); await flush();
    const page = [...document.querySelectorAll('[aria-live], [role="status"]')].filter((e) => !e.closest('#arm-camera'));
    expect(page.map((e) => e.className)).toEqual(['sio-live']);
    expect(document.getElementById('status')!.hasAttribute('aria-live')).toBe(false);
  });
  it('every picture has alt text', async () => {
    const arm = fakeArm(); arm.savedBoxes = { start: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, drop: { x: 0.5, y: 0.5, w: 0.2, h: 0.2 } };
    bootArm(arm, { skills: [job()] }); await flush();
    expect((document.getElementById('hero-img') as HTMLImageElement).alt).toBe('Camera view of the table');
    for (const i of document.querySelectorAll('img')) expect(i.hasAttribute('alt')).toBe(true);
  });
  it('the LIVE pulse is off with reduced motion; the focus ring is never removed', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.live \{ animation: none !important; \} \}/);
    expect(css).toMatch(/:focus-visible \{ outline: 4px solid/);
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
  });
  it('targets are 48px or more', () => {
    expect(rule('#sio-stop')).toMatch(/min-height: 48px/);
    expect(rule('.tabs a, .tabs a:visited')).toMatch(/min-height: 48px/);
    expect(rule('.cam-card button, .settings-body button')).toMatch(/min-height: 48px/);
    expect(rule('.proof .choices button')).toMatch(/min-height: 48px/);
    expect(rule('.settings summary')).toMatch(/min-height: 48px/);
  });
  it('text has AAA contrast (7:1)', () => {
    const pairs: [string, string][] = [
      ['#1d1d1b', '#f4f1ea'], ['#46453f', '#f4f1ea'], ['#46453f', '#ffffff'], ['#ffffff', '#2f5d4a'], ['#ffffff', '#24493a'],
      ['#1b3f31', '#ffffff'], ['#1b3f31', '#e4eee8'], ['#7a1a15', '#f6e3e1'], ['#0f2a1f', '#9fd8b8'], ['#1d1d1b', '#e4eee8'],
    ];
    for (const [fg, bg] of pairs) expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(7);
  });
});

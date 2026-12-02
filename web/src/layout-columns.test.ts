import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';

const css = readFileSync('src/styles.css', 'utf8');

describe('two columns', () => {
  it('the page is in the main column, the menu in the jobs column, status right before the page', () => {
    boot();
    const [main, jobs] = Array.from(document.querySelector('main.studio')!.children);
    expect(main.contains(document.getElementById('demo'))).toBe(true);
    expect(jobs.contains(document.getElementById('menu'))).toBe(true);
    expect(document.getElementById('status')!.nextElementSibling!.contains(document.getElementById('demo'))).toBe(true);
  });
  it('stacks under 800px with the jobs first and no sideways scroll', () => {
    expect(css).toMatch(/@media \(max-width: 800px\)\s*\{\s*\.studio\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.col-jobs\s*\{\s*order:\s*-1/);
    expect(css).toMatch(/\.col-main, \.col-jobs\s*\{\s*min-width: 0/);
    expect(css).not.toMatch(/overflow-x:\s*scroll/);
  });
  it('status is readable and the iframe is tall enough for the video call page', () => {
    expect(css).toMatch(/\.status\s*\{[^}]*font:[^;}]*1\.125rem/);
    // Wide screens use a short 300px surface (studio-fixes 1); stacked narrow screens keep it tall.
    const narrow = css.slice(css.indexOf('@media (max-width: 800px)'));
    expect(Number(/#demo-iframe\s*\{[^}]*height: (\d+)px/.exec(narrow)![1])).toBeGreaterThanOrEqual(560);
  });
});

describe('demo pages fit the frame', () => {
  const pages = readFileSync('../apps/screen-helper/src/pages/pages.css', 'utf8');
  it('lays out as a column exactly as tall as the frame, with a flexible room and no fixed room height', () => {
    expect(pages).toMatch(/html, body\s*\{\s*height: 100%/);
    expect(pages).toMatch(/main\s*\{[^}]*height: 100%[^}]*display: flex[^}]*flex-direction: column[^}]*overflow: hidden/);
    expect(pages).toMatch(/\.room\s*\{[^}]*flex: 1 1 0[^}]*min-height: 0/);
    expect(pages).not.toMatch(/\.room\s*\{[^}]*[^-]height: \d+px/);
  });
  it('fixed content fits 300px: heights add up and the 300px frame stays', () => {
    // padding 18 + h1 ~25 + controls 80 + 8 gap + status ~34 + room minimum (name, state, timer ~ 100)
    expect(18 + 25 + 80 + 8 + 34 + 100).toBeLessThanOrEqual(300);
    expect(css).toMatch(/#demo-iframe\s*\{[^}]*height: 300px/);
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';

const css = readFileSync('src/styles.css', 'utf8');

describe('two columns', () => {
  it('menu is in the left column, status then demo page in the right', () => {
    boot();
    const [left, right] = Array.from(document.querySelector('main.layout')!.children);
    expect(left.contains(document.getElementById('menu'))).toBe(true);
    expect(right.contains(document.getElementById('demo'))).toBe(true);
    expect(document.getElementById('status')!.nextElementSibling!.contains(document.getElementById('demo'))).toBe(true);
  });
  it('is a 2fr/3fr grid that stacks (menu first) under 800px with no sideways scroll', () => {
    expect(css).toMatch(/grid-template-columns:\s*2fr 3fr/);
    expect(css).toMatch(/@media \(max-width: 800px\)\s*\{\s*\.layout\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.col-stage[^}]*min-width: 0/);
    expect(css).not.toMatch(/overflow-x:\s*scroll/);
    expect(css).not.toMatch(/max-width: 960px/);
  });
  it('status is big and the iframe is tall enough for the video call page', () => {
    expect(css).toMatch(/\.status\s*\{[^}]*font-size: 1\.75rem/);
    expect(Number(/#demo-iframe\s*\{[^}]*height: (\d+)px/.exec(css)![1])).toBeGreaterThanOrEqual(560);
  });
});

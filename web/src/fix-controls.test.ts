import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';

const css = readFileSync('src/styles.css', 'utf8');
describe('helper controls', () => {
  it('Teach a job, Set up my switch and Scan speed share one control style', () => {
    boot();
    const ctl = ['#teach-section > summary', '#setup-open', '#speed-section > summary'].map((q) => document.querySelector(q)!);
    expect(ctl.map((c) => c.textContent!.trim())).toEqual(['Teach a job', 'Set up my switch', 'Scan speed']);
    expect(ctl[1].tagName).toBe('BUTTON');
    // one shared rule covers summaries and the setup button: 48px, 1px outline, no underline
    const rule = /\.helper summary, \.linklike \{([^}]*)\}/.exec(css)![1];
    expect(rule).toMatch(/min-height: 48px/);
    expect(rule).toMatch(/border: 1px solid/);
    expect(rule).toMatch(/text-decoration: none/);
    expect(css).not.toMatch(/\.helper summary \{ color/);
  });
});

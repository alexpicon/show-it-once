import { describe, it, expect } from 'vitest';
import { LogView, GLYPHS } from './log-view.js';
import { boot } from './test-utils.js';
import { ARM_SKILLS } from './skills/demo-skills.js';

describe('timeline dots', () => {
  it('each state has its own shape and a text word for screen readers', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const v = new LogView(root);
    const a = v.begin('a'); const b = v.begin('b'); const c = v.begin('c'); const d = v.begin('d');
    const glyph = (e: { li: HTMLElement }) => (e.li.querySelector('.tl-dot') as HTMLElement).dataset.glyph;
    const word = (e: { li: HTMLElement }) => e.li.querySelector('.tl-state')!.textContent;
    expect([glyph(a), word(a)]).toEqual(['ring', 'Waiting.']);
    v.pass(a, 1); v.fail(b, 'no', 1); v.settle();
    expect([glyph(a), word(a)]).toEqual(['check', 'Passed.']);
    expect([glyph(b), word(b)]).toEqual(['cross', 'Failed, stopped.']);
    expect([glyph(c), word(c)]).toEqual(['square', 'Stopped.']);
    expect(glyph(d)).toBe('square');
    expect(new Set(Object.values(GLYPHS).map((g) => g.svg)).size).toBe(4);
    expect(c.li.querySelector('.tl-dot')!.getAttribute('aria-hidden')).toBe('true');
  });
  it('a stopped step looks different from a pending one in a real run', async () => {
    const { app } = boot();
    await app.run(ARM_SKILLS[0]);
    expect(document.querySelectorAll('#log .tl-dot[data-glyph="ring"]').length).toBe(0);
  });
});

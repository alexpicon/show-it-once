import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';

const css = readFileSync('src/styles.css', 'utf8');
describe('above the fold', () => {
  it('call surface is about 300px tall on wide screens', () => {
    expect(css).toMatch(/#demo-iframe\s*\{[^}]*height: 300px/);
  });
  it('checks and arm clip sit in the main column right under the surface; jobs stay on the right', () => {
    boot();
    const main = document.querySelector('.col-main')!;
    const stage = main.querySelector('.stage-view')!;
    expect(stage.nextElementSibling!.classList.contains('under')).toBe(true);
    expect(main.querySelector('.under #log')).not.toBeNull();
    expect(main.querySelector('.under #clip-card')).not.toBeNull();
    expect(document.querySelector('.col-jobs #menu')).not.toBeNull();
    expect(css).toMatch(/\.studio\s*\{[^}]*grid-template-columns: minmax\(0, 3fr\) minmax\(0, 2fr\)/);
  });
});

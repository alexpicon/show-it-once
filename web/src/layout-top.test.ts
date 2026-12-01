import { describe, it, expect } from 'vitest';
import { boot } from './test-utils.js';

describe('top line and About', () => {
  it('has one plain sentence and a keys line', () => {
    boot();
    expect(document.getElementById('tagline')!.textContent).toBe("Someone shows a task once. Then a person who can't use their hands runs it with one button.");
    expect(document.getElementById('keys')!.textContent).toBe('Space = switch. Escape = STOP.');
  });
  it('keeps the safety lines in About, not in the header', () => {
    boot();
    const about = document.getElementById('about')!;
    expect(about.textContent).toMatch(/STOP works when this page is focused/);
    expect(about.textContent).toMatch(/hand on the power switch/);
    expect(document.querySelector('header')!.textContent).not.toMatch(/power switch|focused/);
    expect(document.body.lastElementChild!.contains(about)).toBe(true);
  });
});

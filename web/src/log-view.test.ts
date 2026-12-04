import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LogView } from './log-view.js';

describe('LogView', () => {
  it('is a plain list (not live) and labels recordings', () => {
    document.body.innerHTML = '<section id="r"></section>';
    const v = new LogView(document.getElementById('r')!);
    const list = document.querySelector('ol')!;
    expect(list.hasAttribute('role')).toBe(false);   // the page's one live region is the menu's
    expect(list.hasAttribute('aria-live')).toBe(false);
    v.clear('Log', true);
    v.add('Move', 'ok', 0.4);
    v.add('Press', "The clock isn't on its spot.", 1.25);
    expect(document.body.textContent).toMatch(/Recording, not live/);
    const items = [...document.querySelectorAll('li')];
    expect(items[0].dataset.state).toBe('passed');
    expect(items[0].textContent).toMatch(/Passed\./);
    expect(items[1].dataset.state).toBe('failed');
    expect(items[1].textContent).toMatch(/Failed, stopped\./);
    expect(items[1].textContent).toMatch(/The clock isn't on its spot\./);
  });
  it('page labels the placeholder clip and has captions-equivalent log', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('Placeholder clip');
    expect(html).toContain('id="log"');
  });
});

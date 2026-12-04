import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const load = (f: string) => { document.documentElement.innerHTML = readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''); return document.querySelector('header.topbar')!; };

describe.each([['index.html', 'Demo'], ['arm.html', 'Live arm']])('top bar on %s', (file, current) => {
  it('has the wordmark, two tabs in order and STOP last', () => {
    const bar = load(file);
    expect(bar.querySelector('.wordmark')!.textContent).toContain('Show It Once');
    const tabs = [...bar.querySelectorAll('nav a')];
    expect(tabs.map((a) => a.textContent)).toEqual(['Demo', 'Live arm']);
    expect(tabs.map((a) => a.getAttribute('href'))).toEqual(['index.html', 'arm.html']);
    expect(bar.lastElementChild!.id).toBe('topbar-stop');
  });
  it(`marks only "${current}" as the current page`, () => {
    const bar = load(file);
    const marked = [...bar.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent);
    expect(marked).toEqual([current]);
  });
});

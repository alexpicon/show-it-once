import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('font licences', () => {
  for (const f of ['newsreader', 'hanken-grotesk']) {
    it(`${f} has its OFL.txt in public/fonts (shipped by the build)`, () => {
      const p = `public/fonts/${f}/OFL.txt`;
      expect(existsSync(p)).toBe(true);
      expect(readFileSync(p, 'utf8')).toMatch(/SIL Open Font License, Version 1\.1/);
    });
  }
  it('README lists both fonts in the libraries section', () => {
    const r = readFileSync('../README.md', 'utf8');
    const lib = r.slice(r.indexOf('## Libraries'), r.indexOf('## How I used Kiro'));
    expect(lib).toMatch(/Newsreader/);
    expect(lib).toMatch(/Hanken Grotesk/);
  });
});

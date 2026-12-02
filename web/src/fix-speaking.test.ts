import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const v = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(css)![1];

describe('SPEAKING on the lit card', () => {
  it('uses the ink colour', () => {
    expect(css).toMatch(/\.row-speaking \{[^}]*color: var\(--ink\)/);
    expect(css).toMatch(/\.bars i \{[^}]*background: var\(--ink\)/);
  });
  it('ink on the lit card is at least 7:1 (AAA); green was 6.35:1', () => {
    expect(ratio(v('green'), v('green-tint'))).toBeLessThan(7);
    expect(ratio(v('ink'), v('green-tint'))).toBeGreaterThanOrEqual(7);
  });
});

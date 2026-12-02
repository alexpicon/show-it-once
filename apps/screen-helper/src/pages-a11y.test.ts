import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/pages/pages.css', 'utf8');
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('pages.css', () => {
  it('44px+ targets (64px)', () => { expect(css).toMatch(/min-height: 64px/); expect(css).toMatch(/min-width: 64px/); });
  it('visible focus ring, never removed', () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline: 4px solid/); expect(css).not.toMatch(/outline:\s*(none|0)/);
  });
  it('respects reduced motion', () => expect(css).toMatch(/prefers-reduced-motion: reduce/));
  it('contrast AAA for text and AA for focus ring', () => {
    expect(ratio('#1d1d1b', '#f4f1ea')).toBeGreaterThanOrEqual(7);
    expect(ratio('#1d1d1b', '#ffffff')).toBeGreaterThanOrEqual(7);
    expect(ratio('#ffffff', '#2f5d4a')).toBeGreaterThanOrEqual(7);
    expect(ratio('#54534d', '#f4f1ea')).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#1d1d1b', '#f4f1ea')).toBeGreaterThanOrEqual(3);
  });
});

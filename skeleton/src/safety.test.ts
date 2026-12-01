import { it, expect } from 'vitest';
import fc from 'fast-check';
import { clampSpeed, MAX_SPEED, HONEST_LINE } from './safety.js';

it('clamp stays within 0..MAX_SPEED', () => {
  fc.assert(fc.property(fc.oneof(fc.double(), fc.integer(), fc.string(), fc.constant(undefined)), (v) => {
    const o = clampSpeed(v);
    expect(o).toBeLessThanOrEqual(MAX_SPEED);
    expect(o).toBeGreaterThanOrEqual(0);
  }));
});
it('keeps in-range values and has the honest line', () => {
  expect(clampSpeed(0.2)).toBe(0.2);
  expect(HONEST_LINE).toContain('STOP works when this page is focused');
});

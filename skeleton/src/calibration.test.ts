import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { scanTimeFromDelays, DEFAULT_DWELL_MS } from './calibration.js';
import { MIN_DWELL_MS, MAX_DWELL_MS } from './scanner.js';

const delays = fc.array(fc.integer({ min: 0, max: 20000 }), { minLength: 1, maxLength: 30 });
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

describe('scanTimeFromDelays', () => {
  it('is always within the scanner bounds', () => {
    fc.assert(fc.property(fc.array(fc.double({ noNaN: false }), { maxLength: 20 }), fc.integer({ min: 0, max: 3000 }), (d, m) => {
      const t = scanTimeFromDelays(d, m);
      expect(t).toBeGreaterThanOrEqual(MIN_DWELL_MS);
      expect(t).toBeLessThanOrEqual(MAX_DWELL_MS);
    }));
  });
  it('is never shorter than the median plus the margin (up to the MAX cap, and 1 ms of rounding)', () => {
    fc.assert(fc.property(delays, fc.integer({ min: 0, max: 3000 }), (d, m) => {
      const t = scanTimeFromDelays(d, m);
      expect(t).toBeGreaterThanOrEqual(Math.min(MAX_DWELL_MS, med(d) + m) - 1);
    }));
  });
  it('slow presses give slower scanning than fast ones', () => {
    expect(scanTimeFromDelays([600, 700, 650])).toBeLessThan(scanTimeFromDelays([1800, 2200, 2000]));
  });
  it('examples', () => {
    expect(scanTimeFromDelays([1000, 1200, 1100, 1500, 1000])).toBe(2000);
    expect(scanTimeFromDelays([])).toBe(DEFAULT_DWELL_MS);
    expect(scanTimeFromDelays([0], 0)).toBe(MIN_DWELL_MS);
    expect(scanTimeFromDelays([9000])).toBe(MAX_DWELL_MS);
  });
});

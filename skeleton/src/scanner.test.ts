import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';
import { Scanner } from './scanner.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const items = ['a', 'b', 'c'];

describe('scanner', () => {
  it('highlights index floor(t/dwell) mod n, and selection equals highlighted', () => {
    fc.assert(fc.property(fc.integer({ min: 10, max: 2000 }), fc.integer({ min: 0, max: 50 }), fc.integer({ min: 0, max: 9 }), (dwell, k, off) => {
      const hl: number[] = []; const sel: string[] = [];
      const s = new Scanner(items, dwell, { highlight: (i) => hl.push(i), select: (it) => sel.push(it) });
      s.start();
      const t = k * dwell + Math.min(off, dwell - 1);
      vi.advanceTimersByTime(t);
      const want = k % items.length;
      expect(hl[hl.length - 1]).toBe(want);
      s.press();
      expect(sel).toEqual([items[want]]);
      vi.advanceTimersByTime(dwell * 5);
      expect(hl.length).toBe(k + 1); // no more highlights after select
    }));
  });
  it('speed change applies from next item on', () => {
    const hl: number[] = [];
    const s = new Scanner(items, 1000, { highlight: (i) => hl.push(i) });
    s.start(); s.setDwell(100);
    vi.advanceTimersByTime(999); expect(hl).toEqual([0]);
    vi.advanceTimersByTime(1); expect(hl).toEqual([0, 1]);
    vi.advanceTimersByTime(100); expect(hl).toEqual([0, 1, 2]);
  });
  it('stop halts from scanning; press when not scanning does nothing', () => {
    const sel = vi.fn(); const stop = vi.fn(); const hl = vi.fn();
    const s = new Scanner(items, 100, { select: sel, stop, highlight: hl });
    s.press(); expect(sel).not.toHaveBeenCalled();
    s.start(); s.stop(); vi.advanceTimersByTime(1000);
    expect(hl).toHaveBeenCalledTimes(1); expect(stop).toHaveBeenCalled();
    s.press(); expect(sel).not.toHaveBeenCalled(); expect(s.state).toBe('stopped');
  });
  it('empty list stays idle', () => {
    const s = new Scanner<string>([], 100); s.start(); expect(s.state).toBe('idle');
  });
});

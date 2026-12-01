import { it, expect, vi } from 'vitest';
import { Speech } from './speech.js';

function mock() { return { speak: vi.fn(), cancel: vi.fn() } as any; }
it('speaks with rate, toggles, cancels', () => {
  const m = mock(); const s = new Speech(m);
  s.setRate(1.5); s.speak('hi');
  expect(m.speak).toHaveBeenCalledTimes(1);
  expect(m.speak.mock.calls[0][0].rate).toBe(1.5);
  s.setEnabled(false); expect(m.cancel).toHaveBeenCalled();
  s.speak('no'); expect(m.speak).toHaveBeenCalledTimes(1);
});
it('no-op without speechSynthesis and survives throws', () => {
  const s = new Speech(undefined);
  expect(s.available).toBe(false); s.speak('x'); s.cancel();
  const m = mock(); m.speak.mockImplementation(() => { throw new Error('x'); });
  expect(() => new Speech(m).speak('x')).not.toThrow();
});

import { describe, it, expect, vi } from 'vitest';
import { bootSetup, $ } from './setup-helpers.js';

describe('Space on the focused "Press here" button', () => {
  it('is one press: keydown and keyup are both prevented, so the button never also clicks', async () => {
    const b = bootSetup([0]);
    const press = vi.spyOn(b.app.setup, 'press');
    $('setup-open').click();
    await b.advance(1500);
    const btn = $('setup-press');
    const fire = (type: 'keydown' | 'keyup') => {
      const e = new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true });
      btn.dispatchEvent(e); return e;
    };
    expect(fire('keydown').defaultPrevented).toBe(true);
    expect(fire('keyup').defaultPrevented).toBe(true);
    expect(press).toHaveBeenCalledTimes(1);
  });
});

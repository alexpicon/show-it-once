import { describe, it, expect } from 'vitest';
import { bootArm, click, fakeArm, flush } from './arm-test-kit.js';

describe('Slow mode is shared with the service (task 5)', () => {
  it('the page tells the adapter at start and on every change', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    expect(arm.slowCalls).toEqual([true]);
    const box = document.getElementById('arm-slow') as HTMLInputElement;
    box.checked = false; box.dispatchEvent(new Event('change'));
    expect(arm.slowCalls).toEqual([true, false]);
  });
});

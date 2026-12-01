import { describe, it, expect, vi } from 'vitest';
import { key, memStorage } from './test-utils.js';
import { SCAN_TIME_KEY } from './switch-setup.js';
import { bootSetup, $ } from './setup-helpers.js';

async function runCues(app: ReturnType<typeof bootSetup>, presses: Array<number | null>) {
  for (const d of presses) {
    await app.advance(1500);
    if (d === null) await app.advance(5000);
    else { await app.advance(d); key(' '); await app.advance(0); }
  }
}

describe('missed cues are left out', () => {
  it('one miss does not pin the scan time to the 5 s max', async () => {
    const b = bootSetup([0]);
    $('setup-open').click();
    await runCues(b, [1000, 1200, null, 1400, 1600]);
    await vi.waitFor(() => expect(b.app.setup.active).toBe(false));
    expect(b.app.setup.delays).toEqual([1000, 1200, 1400, 1600]);
    expect(b.app.menu.scanner.dwellMs).toBeLessThan(5000);
    expect($('setup-result').textContent).toMatch(/^Your scan time is/);
  });
  it('3 or more misses keep the old time and say to try again', async () => {
    const storage = memStorage();
    const b = bootSetup([0], storage);
    b.app.menu.setScanTime(3000);
    $('setup-open').click();
    await runCues(b, [1000, null, null, null, 1000]);
    await vi.waitFor(() => expect(b.app.setup.active).toBe(false));
    expect(b.app.menu.scanner.dwellMs).toBe(3000);
    expect(storage.getItem(SCAN_TIME_KEY)).toBeNull();
    expect($('setup-result').textContent).toBe("I didn't catch enough presses. Let's try again.");
    expect(b.spoken).toContain("I didn't catch enough presses. Let's try again.");
  });
});

import { describe, it, expect, vi } from 'vitest';
import { memStorage } from './test-utils.js';
import { SCAN_TIME_KEY } from './switch-setup.js';
import { bootSetup, $ } from './setup-helpers.js';

describe('STOP cancels setup', () => {
  it('the STOP button cancels and keeps the old scan time', async () => {
    const storage = memStorage();
    const b = bootSetup([0], storage);
    b.app.menu.setScanTime(3000);
    $('setup-open').click();
    await b.advance(1500);
    $('sio-stop').click();
    await vi.waitFor(() => expect($('setup').hidden).toBe(true));
    expect(b.app.setup.active).toBe(false);
    expect(b.app.menu.scanner.dwellMs).toBe(3000);
    expect(storage.getItem(SCAN_TIME_KEY)).toBeNull();
    expect($('setup-result').textContent).toMatch(/cancelled/);
  });
  it('Escape pressed inside the demo iframe cancels setup', async () => {
    const b = bootSetup([0]);
    $('setup-open').click();
    await b.advance(1500);
    const d = b.app.frame.pageDocument;
    d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await vi.waitFor(() => expect($('setup').hidden).toBe(true));
    expect($('setup-result').textContent).toMatch(/cancelled/);
  });
});

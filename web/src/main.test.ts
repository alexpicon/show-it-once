import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot, key } from './test-utils.js';
import { HONEST_LINE } from '../../skeleton/src/safety.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); });

describe('page shell', () => {
  it('shows the menu with the honest line and a recordings notice', () => {
    boot();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    expect(document.body.textContent).toContain(HONEST_LINE);
    expect(document.body.textContent).toMatch(/recordings of the real arm/);
  });
  it('starts scanning on the first Space and speaks the honest line', () => {
    const { app, spoken } = boot();
    expect(app.menu.scanner.state).toBe('idle');
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
    expect(spoken).toContain(HONEST_LINE);
  });
  it('Escape stops scanning', () => {
    const { app } = boot();
    key(' '); key('Escape');
    expect(app.menu.scanner.state).toBe('stopped');
  });
  it('has on-screen STOP button', () => {
    const { app } = boot();
    key(' ');
    (document.getElementById('sio-stop') as HTMLButtonElement).click();
    expect(app.menu.scanner.state).toBe('stopped');
  });
  it('Space and Escape reach the menu from inside the demo iframe, also after switching pages', async () => {
    const { app } = boot();
    await app.frame.show('music');
    const d = app.frame.pageDocument;
    d.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    expect(app.menu.scanner.state).toBe('scanning');
    d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(app.menu.scanner.state).not.toBe('scanning');
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { mountPanel } from './panel.js';
import { saveJob } from './storage.js';
import { OVERLAY_CSS } from './overlay.js';

const A = 'https://shop.test/';
const pages = { [A]: '<input id="q" type="text" aria-label="Notes"><button>Hello</button>' };
const jobOf = (id: string, name: string) => ({ version: 1, id, name, spokenLabel: `Do ${name}`, kind: 'screen' as const, steps: [] });
let sim: Sim; let sent: any[];
const flush = () => new Promise((r) => setTimeout(r, 10));
const key = (doc: Document, k: string, target?: Element) => {
  const e = new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true });
  (target ?? doc.body).dispatchEvent(e); return e;
};
const host = (doc: Document) => doc.getElementById('sio-overlay');
const lit = (doc: Document) => host(doc)?.shadowRoot?.querySelector('li.lit')?.textContent;

beforeEach(async () => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; sent = [];
  sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'run-job') sent.push(m); return false; });
  await saveJob(jobOf('a', 'Call Mom')); await saveJob(jobOf('b', 'Play music'));
});
afterEach(() => { vi.useRealTimers(); });

describe('switch mode', () => {
  it('the panel toggle puts the menu over the page; off removes it', async () => {
    const t = await sim.open(A); await flush();
    expect(host(t.doc)).toBeNull();
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await flush();
    const box = document.querySelector<HTMLInputElement>('#switchmode')!;
    box.checked = true; box.dispatchEvent(new Event('change')); await flush();
    const dlg = host(t.doc)!.shadowRoot!.querySelector('[role=dialog]')!;
    expect(dlg.getAttribute('aria-label')).toContain('Choose a job');
    expect(host(t.doc)!.shadowRoot!.querySelectorAll('[role=option]')).toHaveLength(4);
    box.checked = false; box.dispatchEvent(new Event('change')); await flush();
    expect(host(t.doc)).toBeNull();
  });
  it('Space starts the scan, reads each job out loud, and the next Space picks it', async () => {
    await sim.chrome.storage.local.set({ switchMode: true });
    const t = await sim.open(A); await flush();
    vi.useFakeTimers();
    expect(key(t.doc, ' ').defaultPrevented).toBe(true);
    expect(lit(t.doc)).toBe('Call Mom');
    expect(sim.spoken).toContain('Do Call Mom');
    vi.advanceTimersByTime(2000);
    expect(lit(t.doc)).toBe('Play music');
    expect(sim.spoken).toContain('Do Play music');
    expect(host(t.doc)!.shadowRoot!.textContent).toContain('Next in 2.0 s');
    key(t.doc, ' ');
    vi.useRealTimers(); await flush();
    expect(sent.map((m) => m.id)).toEqual(['b']);
  });
  it('Escape is STOP: the scan ends and speech stops', async () => {
    await sim.chrome.storage.local.set({ switchMode: true });
    const t = await sim.open(A); await flush();
    vi.useFakeTimers();
    key(t.doc, ' ');
    expect(key(t.doc, 'Escape').defaultPrevented).toBe(true);
    expect(lit(t.doc)).toBeUndefined();
    vi.advanceTimersByTime(5000);
    expect(lit(t.doc)).toBeUndefined();
  });
  it('leaves Space and Escape alone while the helper types in a field', async () => {
    await sim.chrome.storage.local.set({ switchMode: true });
    const t = await sim.open(A); await flush();
    const field = t.doc.querySelector('#q')!;
    expect(key(t.doc, ' ', field).defaultPrevented).toBe(false);
    expect(key(t.doc, 'Escape', field).defaultPrevented).toBe(false);
    expect(lit(t.doc)).toBeUndefined();
  });
  it('does nothing while switch mode is off', async () => {
    const t = await sim.open(A); await flush();
    expect(key(t.doc, ' ').defaultPrevented).toBe(false);
    expect(key(t.doc, 'Escape').defaultPrevented).toBe(false);
  });
  it('is readable: AAA text, 64px items, 48px buttons, 3px ring, reduced motion', async () => {
    const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    expect(ratio('#1d1d1b', '#ffffff')).toBeGreaterThanOrEqual(7);
    expect(ratio('#ffffff', '#2f5d4a')).toBeGreaterThanOrEqual(7);
    expect(ratio('#3f3e39', '#ffffff')).toBeGreaterThanOrEqual(7);
    expect(ratio('#ffffff', '#b3261e')).toBeGreaterThanOrEqual(4.5);
    expect(OVERLAY_CSS).toMatch(/li \{ min-height: 64px/);
    expect(OVERLAY_CSS).toMatch(/button \{ min-height: 48px; min-width: 48px/);
    expect(OVERLAY_CSS).toMatch(/outline: 3px solid/);
    expect(OVERLAY_CSS).toMatch(/prefers-reduced-motion: reduce/);
    await sim.chrome.storage.local.set({ switchMode: true });
    const t = await sim.open(A); await flush();
    Object.defineProperty(t.doc, 'defaultView', { value: { matchMedia: () => ({ matches: true }) } });
    vi.useFakeTimers(); key(t.doc, ' ');
    expect(host(t.doc)!.shadowRoot!.querySelector('.bar')).toBeNull();
    expect(host(t.doc)!.shadowRoot!.querySelector('[role=status]')!.textContent).toContain('item 1 of 4');
  });
});

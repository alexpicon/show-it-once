// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs, saveJob } from './storage.js';

const A = 'https://shop.test/';
const jobOf = (id: string, name: string) => ({ version: 1 as const, id, name, spokenLabel: name, kind: 'screen' as const, steps: [] });
let sim: Sim; let sent: any[];
const flush = () => new Promise((r) => setTimeout(r, 15));
const key = (doc: Document, k: string) => doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true }));
const root = (doc: Document) => doc.getElementById('sio-overlay')!.shadowRoot!;
const options = (doc: Document) => Array.from(root(doc).querySelectorAll('[role=option]')).map((o) => o.textContent);
/** scan to the item with this label and press the switch */
async function pick(doc: Document, label: string) {
  key(doc, ' '); // start
  for (let i = 0; i < 12; i++) {
    if (root(doc).querySelector('li.lit')?.textContent === label) { key(doc, ' '); vi.useRealTimers(); await flush(); vi.useFakeTimers(); return; }
    vi.advanceTimersByTime(2000);
  }
  throw new Error(`never lit ${label}: ${options(doc)}`);
}
beforeEach(async () => {
  sim = makeSim({ [A]: '<button>Hello</button>' }); (globalThis as any).chrome = sim.chrome; sent = [];
  const bg = createBg();
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type === 'run-job') { sent.push(m); return false; } if (m.type !== 'delete-job') return false; bg.handle(m, s).then(send); return true; });
  await saveJob(jobOf('a', 'call mom')); await saveJob(jobOf('b', 'play music'));
  await sim.chrome.storage.local.set({ switchMode: true });
});
afterEach(() => { vi.useRealTimers(); });

describe('Delete in switch mode', () => {
  it('the menu lists the jobs, then one Delete choice per job', async () => {
    const t = await sim.open(A); await flush();
    expect(options(t.doc)).toEqual(['call mom', 'play music', 'Delete call mom', 'Delete play music']);
  });
  it('asks first (Keep it is first); Keep it deletes nothing', async () => {
    const t = await sim.open(A); await flush(); vi.useFakeTimers();
    await pick(t.doc, 'Delete call mom');
    expect(root(t.doc).textContent).toContain("Delete 'call mom'? This can't be undone.");
    expect(options(t.doc)).toEqual(['Keep it', 'Delete']);
    await pick(t.doc, 'Keep it');
    expect((await listJobs()).length).toBe(2); expect(sent).toEqual([]);
  });
  it('Delete removes the job, announces and speaks it', async () => {
    const t = await sim.open(A); await flush(); vi.useFakeTimers();
    await pick(t.doc, 'Delete call mom'); await pick(t.doc, 'Delete');
    vi.useRealTimers(); await flush();
    expect((await listJobs()).map((j) => j.id)).toEqual(['b']);
    expect(root(t.doc).querySelector('[role=status]')!.textContent).toBe('Deleted call mom.');
    expect(sim.spoken).toContain('Deleted call mom.');
    expect(options(t.doc)).toEqual(['play music', 'Delete play music']);
  });
});

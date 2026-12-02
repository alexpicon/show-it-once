// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';

const A = 'https://shop.test/', B = 'https://other.test/';
let sim: Sim; let bg: ReturnType<typeof createBg>; let notes: string[];
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => {
  sim = makeSim({ [A]: '<button>Go</button>', [B]: '<button>Elsewhere</button>' }); (globalThis as any).chrome = sim.chrome; bg = createBg(); notes = [];
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type === 'note') { notes.push(m.text); return false; }
    if (m.type !== 'step-recorded' && m.type !== 'teach-click') return false;
    bg.handle(m, s).then(send); return true;
  });
});
const click = (t: any) => t.doc.querySelector('button').click();

describe('clicking in a different tab while teaching', () => {
  it('tells the panel to go back, and records nothing', async () => {
    const a = await sim.open(A);
    expect((await bg.handle({ type: 'teach-start' })).ok).toBe(true);
    const b = await sim.open(B);
    await sim.chrome.tabs.sendMessage(b.id, { type: 'teach-on', startAt: 0 }); // the page there records too
    click(b); await wait();
    expect(notes).toContain("You're clicking in a different tab. Go back to the page you started on.");
    expect((await bg.handle({ type: 'teach-state' })).steps).toEqual([]);
    click(a); await wait();
    expect((await bg.handle({ type: 'teach-state' })).steps).toHaveLength(1);
  });
  it('says nothing when no teaching is going on', async () => {
    const a = await sim.open(A);
    expect(await bg.handle({ type: 'step-recorded', step: { id: 's1' } }, { tab: { id: a.id } })).toBeUndefined();
    expect(notes).toEqual([]);
  });
});

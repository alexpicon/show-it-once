// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';

const A = 'https://shop.test/';
let sim: Sim; let bg: ReturnType<typeof createBg>;
const REASON = "I can't record on this page. Reload the page and try again.";
beforeEach(() => { sim = makeSim({ [A]: '<button>Go</button>' }); (globalThis as any).chrome = sim.chrome; bg = createBg(); });

describe('teach-start only says ok when the page is recording', () => {
  it('a working page: ok after recording: true', async () => {
    const t = await sim.open(A);
    expect(await bg.handle({ type: 'teach-start' })).toEqual({ ok: true });
    expect(await t.core!.handle({ type: 'teach-on', startAt: 0 })).toEqual({ ok: true, recording: true });
  });
  it('an old copy answers ok without recording: inject once, then ok', async () => {
    const t = await sim.open(A);
    const fresh = t.core!; let injected = 0;
    t.core = { handle: async () => ({ ok: true }) } as any; // the stale copy
    sim.chrome.scripting.executeScript = async () => { injected++; t.core = fresh; };
    expect(await bg.handle({ type: 'teach-start' })).toEqual({ ok: true });
    expect(injected).toBe(1);
  });
  it('no copy answers at all: injects, then ok', async () => {
    const t = await sim.open(A);
    const fresh = t.core!; t.core = null;
    sim.chrome.scripting.executeScript = async () => { t.core = fresh; };
    expect(await bg.handle({ type: 'teach-start' })).toEqual({ ok: true });
  });
  it('still not recording after one injection: says why, and teaches nothing', async () => {
    const t = await sim.open(A);
    t.core = { handle: async () => ({ ok: true }) } as any;
    let injected = 0; sim.chrome.scripting.executeScript = async () => { injected++; };
    expect(await bg.handle({ type: 'teach-start' })).toEqual({ ok: false, reason: REASON });
    expect(injected).toBe(1);
    expect((await bg.handle({ type: 'teach-state' })).teaching).toBe(false);
  });
});

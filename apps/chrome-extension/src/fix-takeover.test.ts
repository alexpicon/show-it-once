// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { claimPage, type Owner } from './takeover.js';
import { makeSim } from './page-sim.js';

const owner = (alive: boolean, log: string[] = [], name = 'x'): Owner => ({ alive: () => alive, dispose: () => { log.push(`dispose ${name}`); } });

describe('a new content copy takes over from a dead one', () => {
  it('first copy claims the page', () => { const w: any = {}; expect(claimPage(w, owner(true))).toBe(true); });
  it('a live copy keeps the page', () => {
    const w: any = {}, log: string[] = [];
    claimPage(w, owner(true, log, 'old'));
    expect(claimPage(w, owner(true, log, 'new'))).toBe(false);
    expect(log).toEqual([]);
  });
  it('a dead copy (its chrome.runtime.id is gone) is stopped and replaced', () => {
    const w: any = {}, log: string[] = [];
    const mine = owner(true, log, 'new');
    claimPage(w, owner(false, log, 'old'));
    expect(claimPage(w, mine)).toBe(true);
    expect(log).toEqual(['dispose old']);
    expect(w.__sio).toBe(mine);
  });
  it('a dead copy that throws when asked is still replaced', () => {
    const w: any = { __sio: { alive() { throw new Error('Extension context invalidated.'); }, dispose() { throw new Error('dead'); } } };
    expect(claimPage(w, owner(true))).toBe(true);
  });
  it('dispose stops the old copy listening: Space no longer reaches it', async () => {
    const sim = makeSim({ 'https://a.test/': '<button>Go</button>' });
    (globalThis as any).chrome = sim.chrome;
    const t = await sim.open('https://a.test/');
    await new Promise((r) => setTimeout(r, 10));
    const sent: string[] = [];
    const orig = sim.chrome.runtime.sendMessage;
    sim.chrome.runtime.sendMessage = (m: any) => { sent.push(m.type); return orig(m); };
    t.core!.dispose();
    t.doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(sent).toEqual([]);
  });
});

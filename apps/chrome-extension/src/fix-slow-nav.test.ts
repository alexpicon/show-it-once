// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/', B = 'https://shop.test/two';
const pages = { [A]: `<button data-go="${B}">One</button>`, [B]: '<button>Two</button>' };
const st = (n: number, name: string, url: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {} });
const job: Skill = { version: 1, id: 'j', name: 'Two pages', spokenLabel: 'Two pages', kind: 'screen', steps: [st(1, 'One', A), st(2, 'Two', B)] };
let sim: Sim; let bg: ReturnType<typeof createBg>; let updates: string[];

beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  updates = []; const update = sim.chrome.tabs.update;
  sim.chrome.tabs.update = (id: number, p: any) => { updates.push(p.url); return update(id, p); };
});

describe('a click that navigates late', () => {
  it('the next step waits for the page and never navigates over it', async () => {
    sim.navDelayMs = 120; sim.loadMs = 40;
    const t = await sim.open(A);
    const out = await bg.runJob(job, { tabId: t.id });
    expect(out.status).toBe('done');
    expect(updates).toEqual([]);
    expect(sim.clicks).toEqual(['One', 'Two']);
  });
  it('still opens the page itself when no navigation ever starts', async () => {
    const t = await sim.open(A);
    const quiet = { ...job, steps: [st(1, 'One', A).id ? { ...st(1, 'One', A), params: { role: 'button', name: 'One', url: A } } : st(1, 'One', A), st(2, 'Two', B)] };
    sim.pages[A] = '<button>One</button>'; t.doc.body.innerHTML = '<button>One</button>';
    const bg2 = createBg(); bg2.settleMs.value = 5;
    // shorten the grace period by running through the adapter directly
    const { TabAdapter } = await import('./tab-adapter.js');
    const ad = new TabAdapter({ sendToTab: bg2.sendToTab, tabId: t.id, settleMs: 5, navGraceMs: 30 });
    await ad.check(quiet.steps[0]); await ad.run(quiet.steps[0]);
    expect((await ad.check(quiet.steps[1])).ok).toBe(true);
    expect(updates).toEqual([B]);
  });
});

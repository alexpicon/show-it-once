// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { setSettings } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const pages = { [A]: '<button data-box="10,10,40,40">Join</button><button data-box="60,10,40,40">Call</button>' };
const st = (n: number, name: string, x: number, final?: boolean) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url: A, x, y: 20 }, expect: {}, ...(final ? { final: true } : {}) });
const job: Skill = { version: 1, id: 'j', name: 'Call', spokenLabel: 'Call', kind: 'screen', steps: [st(1, 'Join', 20), st(2, 'Call', 70, true)] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; });

describe('compare mode and final steps', () => {
  it('the spot replay skips the final step, so Call is pressed once', async () => {
    const t = await sim.open(A); await wait(10); await setSettings({ compare: true });
    const rows: any[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'compare-spot') rows.push(...m.rows); return false; });
    const out = await bg.runJob(job, { tabId: t.id });
    expect(out.status).toBe('done');
    expect(sim.clicks).toEqual(['Join', 'Join', 'Call']);
    expect(rows.map((r) => r.result)).toEqual(['✓ Hit Join', 'Skipped: final step']);
  });
});

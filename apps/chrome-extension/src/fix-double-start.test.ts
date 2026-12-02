// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { saveJob } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/', B = 'https://shop.test/two';
const pages = { [A]: `<button data-go="${B}">One</button>`, [B]: '<button>Two</button>' };
const st = (n: number, name: string, url: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {} });
const job: Skill = { version: 1, id: 'j', name: 'Two pages', spokenLabel: 'Two pages', kind: 'screen', steps: [st(1, 'One', A), st(2, 'Two', B)] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; sim.loadMs = 30; });

describe('one run at a time', () => {
  it('two quick run requests start one engine; the second is told why', async () => {
    const t = await sim.open(A); await saveJob(job);
    const said: string[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'status') said.push(m.text); return false; });
    const [a, b] = await Promise.all([bg.handle({ type: 'run-job', id: 'j', tabId: t.id }), bg.handle({ type: 'run-job', id: 'j', tabId: t.id })]);
    expect([a.status, b.status].sort()).toEqual(['busy', 'done']);
    expect(b.reason ?? a.reason).toBe('A job is already running.');
    expect(sim.clicks.filter((c) => c === 'One')).toHaveLength(1);
    expect(said).toContain('A job is already running.');
  });
  it('a run is refused while a rehearsal is going, and a rehearsal while a run is going', async () => {
    const t = await sim.open(A);
    const rehearsal = bg.rehearseJob(job);
    expect((await bg.runJob(job, { tabId: t.id })).status).toBe('busy');
    await rehearsal;
    const run = bg.runJob(job, { tabId: t.id });
    expect((await bg.rehearseJob(job)).status).toBe('busy');
    expect((await run).status).toBe('done');
  });
});

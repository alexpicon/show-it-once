// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { createContent } from './content-core.js';
import { setSettings } from './storage.js';
import { Speech } from '../../../skeleton/src/speech.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/', B = 'https://shop.test/two';
const pages = { [A]: `<button data-go="${B}">One</button>`, [B]: '<button>Two</button>' };
const st = (n: number, name: string, url: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {} });
const job: Skill = { version: 1, id: 'j', name: 'Two pages', spokenLabel: 'Two pages', kind: 'screen', steps: [st(1, 'One', A), st(2, 'Two', B)] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; sim.loadMs = 40; });

describe('the running job survives a sleeping worker', () => {
  it('keeps the running job id in session storage only while it runs', async () => {
    const t = await sim.open(A);
    const run = bg.runJob(job, { tabId: t.id }); await wait(15);
    expect(sim.chrome._session.running).toMatchObject({ id: 'j', name: 'Two pages', tabId: t.id });
    await run;
    expect(sim.chrome._session.running).toBeUndefined();
  });
  it('a restarted worker says the job was cut off, once', async () => {
    const t = await sim.open(A); await wait(10);
    sim.chrome._session.running = { id: 'j', name: 'Two pages', tabId: t.id }; // the old worker died mid-run
    const said: string[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'status') said.push(m.text); return false; });
    const fresh = createBg(); fresh.install(); await wait(20);
    expect(said).toEqual(['Two pages was cut off. The browser stopped my helper. Please start it again.']);
    expect(sim.chrome._notes).toHaveLength(1);
    expect(sim.chrome._session.running).toBeUndefined();
    createBg().install(); await wait(20);
    expect(said).toHaveLength(1);
  });
  it('the page asks for a held connection while a job runs, and lets go after', async () => {
    const calls: boolean[] = [];
    const doc = document.implementation.createHTMLDocument('');
    (globalThis as any).chrome = { storage: { local: { get: async () => ({}) }, onChanged: { addListener() {} } } };
    const core = createContent({ doc, speech: new Speech({ speak() {}, cancel() {} } as any), url: () => A, send: async () => ({}), keepAlive: (on) => calls.push(on) });
    await core.init();
    await core.handle({ type: 'run-state', running: true, name: 'x' });
    await core.handle({ type: 'run-state', running: true, name: 'x' });
    await core.handle({ type: 'run-state', running: false });
    expect(calls).toEqual([true, false]);
  });
});

describe('the morning alarm', () => {
  const creates = () => { const log: any[] = []; const c = sim.chrome.alarms.create; sim.chrome.alarms.create = (n: string, i: any) => { log.push([n, i]); return c(n, i); }; return log; };
  it('is created once, not on every worker start', async () => {
    const log = creates();
    await bg.scheduleMorning(); await bg.scheduleMorning(); await createBg().scheduleMorning();
    expect(log.filter(([n]) => n === 'sio-morning')).toHaveLength(1);
  });
  it('is created again when the time changes', async () => {
    const log = creates();
    await bg.scheduleMorning();
    await setSettings({ rehearseAt: '06:30' });
    await bg.scheduleMorning();
    expect(log).toHaveLength(2);
    expect(new Date(log[1][1].when).getHours()).toBe(6);
  });
});

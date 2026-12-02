// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs } from './storage.js';

const A = 'https://shop.test/';
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => {
  sim = makeSim({ [A]: '<button>Go</button>' }); (globalThis as any).chrome = sim.chrome; bg = createBg();
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type !== 'step-recorded') return false; bg.handle(m, s).then(send); return true; });
});
const save = (name: string) => bg.handle({ type: 'teach-save', name, by: '' });

describe('a refused Save keeps the teaching', () => {
  it('no steps: says so, and the next Save still finds the teaching', async () => {
    await sim.open(A); await bg.handle({ type: 'teach-start' });
    expect(await save('Job')).toEqual({ ok: false, reason: 'No steps were taught.' });
    expect((await bg.handle({ type: 'teach-state' })).teaching).toBe(true);
    expect((await save('Job')).reason).toBe('No steps were taught.'); // not "Nothing is being taught."
  });
  it('no name: says so, keeps the steps, and a named Save then works', async () => {
    const t = await sim.open(A); await bg.handle({ type: 'teach-start' });
    t.doc.querySelector('button')!.click(); await wait();
    expect(await save('  ')).toEqual({ ok: false, reason: 'Give the job a name.' });
    const s = await bg.handle({ type: 'teach-state' });
    expect(s.teaching).toBe(true); expect(s.steps).toHaveLength(1);
    expect((await save('Go job')).ok).toBe(true);
    expect((await listJobs()).map((j) => j.name)).toEqual(['Go job']);
    expect((await bg.handle({ type: 'teach-state' })).teaching).toBe(false);
  });
  it('Cancel still clears it', async () => {
    await sim.open(A); await bg.handle({ type: 'teach-start' });
    expect(await bg.handle({ type: 'teach-cancel' })).toEqual({ ok: true });
    expect((await bg.handle({ type: 'teach-state' })).teaching).toBe(false);
  });
});

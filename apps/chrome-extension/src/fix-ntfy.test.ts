// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { saveJob, setSettings } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://watch.test/';
const pages: Record<string, string> = { [A]: '<button>Resume</button>' };
const job: Skill = { version: 1, id: 'w', name: 'Watch my show', spokenLabel: 'Watch my show', kind: 'screen', steps: [{ id: 's1', action: 'click', params: { role: 'button', name: 'Play', url: A }, expect: {}, final: true }] };
const LINE = "I couldn't reach your helper's phone. I showed a notification instead.";
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const hang = () => vi.fn((_u: string, o: any) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))));

beforeEach(async () => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  await saveJob(job); await bg.rehearseAll(); // broken: no Play button
  await setSettings({ ntfyTopic: 'my-topic' });
  sim.chrome._notes.length = 0;
});

describe('the phone alert', () => {
  it('has a 5 second limit by default', () => { expect(bg.ntfyMs.value).toBe(5000); });
  it('gives up when the phone service hangs, and says so out loud', async () => {
    const f = hang(); (globalThis as any).fetch = f; bg.ntfyMs.value = 40;
    const t = await sim.open(A); await wait(10);
    const t0 = Date.now();
    await bg.handle({ type: 'broken-picked', id: 'w' }, { tab: { id: t.id } }); await wait(10);
    expect(Date.now() - t0).toBeLessThan(400);
    expect(sim.chrome._notes).toHaveLength(1); // the notification still showed
    expect(sim.spoken).toContain(LINE);
  });
  it('also says it when the service answers with an error', async () => {
    (globalThis as any).fetch = vi.fn().mockResolvedValue({ ok: false });
    const t = await sim.open(A); await wait(10);
    await bg.handle({ type: 'broken-picked', id: 'w' }, { tab: { id: t.id } }); await wait(10);
    expect(sim.spoken).toContain(LINE);
  });
  it('says nothing extra when it works', async () => {
    (globalThis as any).fetch = vi.fn().mockResolvedValue({ ok: true });
    const t = await sim.open(A); await wait(10);
    await bg.handle({ type: 'broken-picked', id: 'w' }, { tab: { id: t.id } }); await wait(10);
    expect(sim.spoken).not.toContain(LINE);
  });
});

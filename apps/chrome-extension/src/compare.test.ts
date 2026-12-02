// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { mountPanel } from './panel.js';
import { listJobs, setSettings } from './storage.js';

const A = 'https://call.test/';
const pages = { [A]: '<button data-box="10,10,40,40">Join</button><button data-box="60,10,40,40">Mute</button><button data-box="110,10,40,40">Done</button>' };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (!['teach-start', 'teach-save', 'run-job', 'choice', 'step-recorded', 'hello'].includes(m.type)) return false; bg.handle(m, s).then(send); return true; });
});

async function taughtJoin() {
  const t = await sim.open(A); await wait(10);
  await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
  const join = t.doc.querySelector('button')!;
  join.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 20 }));
  await wait(20);
  t.doc.querySelectorAll('button')[2].dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 20 }));
  await wait(20);
  await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Join call', by: '' });
  return t;
}
const redesign = (t: any) => { const [join, mute] = Array.from(t.doc.querySelectorAll('button')) as Element[]; sim.box(join, 60, 10); sim.box(mute, 10, 10); };

describe('compare: replay by spot', () => {
  it('teaching stores the click point next to the role and name', async () => {
    await taughtJoin();
    const [job] = await listJobs();
    expect(job.steps[0].params).toMatchObject({ role: 'button', name: 'Join', x: 20, y: 20 });
  });
  it('ours finds the moved button by name; the spot replay misses it', async () => {
    const t = await taughtJoin();
    await setSettings({ compare: true });
    redesign(t);
    const [job] = await listJobs();
    const rows: any[] = []; const checks: any[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'compare-spot') rows.push(...m.rows); if (m.type === 'check') checks.push(m); return false; });
    sim.clicks.length = 0;
    const out = await bg.runJob(job, { tabId: t.id });
    expect(out.status).toBe('done');
    expect(rows).toEqual([{ n: 1, text: 'Pressed Join', result: '✗ Clicked Mute, not Join' }, { n: 2, text: 'Pressed Done', result: 'Skipped: final step' }]);
    expect(checks[0].result).toBe('ok');
    expect(sim.clicks).toEqual(['Mute', 'Join', 'Done']); // spot hit Mute, ours pressed Join
  });
  it('the spot replay hits when nothing moved', async () => {
    const t = await taughtJoin(); await setSettings({ compare: true });
    const [job] = await listJobs(); const rows: any[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'compare-spot') rows.push(...m.rows); return false; });
    await bg.runJob(job, { tabId: t.id });
    expect(rows[0].result).toBe('✓ Hit Join');
  });
  it('is off by default: one run, no spot clicks', async () => {
    const t = await taughtJoin(); redesign(t);
    const [job] = await listJobs(); sim.clicks.length = 0;
    await bg.runJob(job, { tabId: t.id });
    expect(sim.clicks).toEqual(['Join', 'Done']);
  });
  it('the panel shows both outcomes side by side, with the demo label', async () => {
    const t = await taughtJoin(); redesign(t);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(20);
    const box = document.querySelector<HTMLInputElement>('#compare')!;
    expect(box.checked).toBe(false);
    expect(document.body.textContent).toContain('Compare: replay by spot');
    expect(document.body.textContent).toContain('For the demo: a replay that remembers where you clicked, like a screen recorder.');
    box.checked = true; box.dispatchEvent(new Event('change')); await wait(10);
    document.querySelector<HTMLElement>('#jobs button')!.click();
    await wait(300);
    const cells = Array.from(document.querySelectorAll('#checks .pair div')).map((d) => d.textContent);
    expect(cells.slice(0, 2)).toEqual(['By spot: ✗ Clicked Mute, not Join', 'Ours: ✓ Found it by name']);
    expect(cells.slice(2)).toEqual(['By spot: Skipped: final step', 'Ours: ✓ Found it by name']);
  });
  it('never names a phone maker', () => {
    for (const f of ['panel.ts', 'bg.ts', 'tab-adapter.ts', 'content-core.ts']) expect(readFileSync(new URL(f, `file://${process.cwd()}/src/`), 'utf8')).not.toMatch(/android|apple|ios/i);
  });
});

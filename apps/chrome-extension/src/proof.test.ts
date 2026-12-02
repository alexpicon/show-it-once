// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { successDelay } from './content-core.js';
import { listJobs, saveJob, setSettings } from './storage.js';
import { mountDemoPage } from '../../screen-helper/src/index.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const page = '<p id="status" role="status">Ready.</p><button>Join</button>';
const pages: Record<string, string> = { [A]: page };
const step = { id: 's1', action: 'click', params: { role: 'button', name: 'Join', url: A }, expect: {}, final: true };
const job = (success?: string): Skill => ({ version: 1, id: 'j', name: 'Call Mom', spokenLabel: 'Call Mom', kind: 'screen', steps: [step], ...(success ? { success: { text: success } } : {}) });
let sim: Sim; let bg: ReturnType<typeof createBg>; let seen: any[];
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
/** the page says Connected after Join, unless it is the "no answer" kind */
const connects = (doc: Document) => doc.addEventListener('click', (e) => { if ((e.target as Element).closest('button')) doc.getElementById('status')!.textContent = 'Connected'; });

beforeEach(() => {
  successDelay.ms = 5; pages[A] = page; sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; seen = [];
  sim.onLoad = connects;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    seen.push(m);
    if (!['step-recorded', 'success-guess', 'teach-start', 'teach-save', 'choice'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('proof it worked', () => {
  it('teaching notes the new text (live region first) and saves it as success; None saves none', async () => {
    const t = await sim.open(A);
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    t.doc.querySelector<HTMLElement>('button')!.click(); await wait(40);
    expect(seen.find((m) => m.type === 'success-guess')).toMatchObject({ text: 'Connected' });
    const saved = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Call Mom', by: 'Sam' });
    expect(saved.skill.success).toEqual({ text: 'Connected' });
    expect((await listJobs())[0].success).toEqual({ text: 'Connected' });
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    t.doc.querySelector<HTMLElement>('button')!.click(); await wait(40);
    const none = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Call Mom 2', by: 'Sam', success: null });
    expect(none.skill.success).toBeUndefined();
  });
  it('success found: says and shows "Done: <job>. I checked: the page says <text>."', async () => {
    const t = await sim.open(A);
    const out = await bg.runJob(job('Connected'), { tabId: t.id });
    expect(out.status).toBe('done');
    expect(sim.spoken).toContain('Done: Call Mom. I checked: the page says Connected.');
    expect(sim.spoken).not.toContain('Done. Call Mom');
    expect(seen.find((m) => m.type === 'run-end')).toMatchObject({ status: 'done', message: 'Done: Call Mom. I checked: the page says Connected.' });
  });
  it("success missing: says it didn't finish and offers Try again, Tell my helper, Stop", async () => {
    await setSettings({ successSecs: 0.2 });
    pages[A] = '<p id="status" role="status">Ready.</p><button>Join</button>'; sim.onLoad = undefined;
    const t = await sim.open(A);
    const run = bg.runJob(job('Connected'), { tabId: t.id });
    await wait(500);
    const why = "Call Mom didn't finish. The page still doesn't say \"Connected\"";
    expect(seen.find((m) => m.type === 'choices')).toMatchObject({ reason: why, options: [{ label: 'Try again' }, { label: 'Tell my helper' }, { label: 'Stop' }] });
    expect(sim.spoken.some((s) => s.includes(why))).toBe(true);
    await sim.chrome.runtime.sendMessage({ type: 'choice', id: 'stop' });
    expect((await run).status).toBe('stopped');
  });
  it('an old job without success runs as before and loads', async () => {
    const old = { version: 1, id: 'o', name: 'Old', spokenLabel: 'Old', kind: 'screen', steps: [step] };
    expect(loadSkill(JSON.stringify(old)).ok).toBe(true);
    expect('success' in (loadSkill(saveSkill(old as Skill)) as any).skill).toBe(false);
    const t = await sim.open(A);
    expect((await bg.runJob(job(), { tabId: t.id })).status).toBe('done');
    expect(sim.spoken).toContain('Done. Call Mom');
    expect(seen.some((m) => m.type === 'choices')).toBe(false);
  });
  it('a rehearsal never checks or mentions success', async () => {
    await saveJob(job('Connected')); pages[A] = page; sim.onLoad = undefined;
    const out = await bg.rehearseJob(job('Connected'));
    expect(out.status).toBe('ok');
    expect(JSON.stringify(seen)).not.toMatch(/page says|didn't finish|Done:/);
  });
});

describe('the No answer switch', () => {
  const html = readFileSync(resolve(process.cwd(), '../screen-helper/src/pages/video-call.html'), 'utf8');
  const body = html.replace(/[\s\S]*<body>/, '').replace(/<script[\s\S]*/, '');
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
  const join = () => Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Join')!;
  beforeEach(() => { mem.clear(); document.body.innerHTML = body; });
  it('Join connects normally', () => {
    mountDemoPage(document, { storage: store }); join().click();
    expect(document.getElementById('state')!.textContent).toBe('Connected');
    expect(document.getElementById('status')!.textContent).toBe('Joined call with Mom.');
  });
  it('with No answer on, Join stays on "Ringing her tablet…", never connects, and the switch is saved', () => {
    mountDemoPage(document, { storage: store });
    const box = document.getElementById('noanswer') as HTMLInputElement;
    box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(mem.get('sio-demo-noanswer')).toBe('1');
    join().click();
    expect(document.getElementById('state')!.textContent).toBe('Ringing her tablet…');
    expect(document.getElementById('status')!.textContent).not.toMatch(/Joined/);
    expect(document.getElementById('timer')!.hidden).toBe(true);
    // a fresh copy of the page (another tab, a reload) starts with it on
    document.body.innerHTML = body; mountDemoPage(document, { storage: store });
    expect((document.getElementById('noanswer') as HTMLInputElement).checked).toBe(true);
  });
});

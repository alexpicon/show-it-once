// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { successDelay } from './content-core.js';
import { saveJob } from './storage.js';
import { mountPanel } from './panel.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const pages: Record<string, string> = { [A]: '<p id="status" role="status">Ready.</p><button>Join</button>' };
const step = { id: 's1', action: 'click', params: { role: 'button', name: 'Join', url: A }, expect: {}, final: true };
const job: Skill = { version: 1, id: 'j', name: 'Call Mom', spokenLabel: 'Call Mom', kind: 'screen', byHand: 7, steps: [step], success: { text: 'Joined call with Mom.' } };
let sim: Sim; let bg: ReturnType<typeof createBg>; let seen: any[]; let t: Awaited<ReturnType<Sim['open']>>;
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const card = () => t.doc.getElementById('sio-overlay')?.shadowRoot ?? null;
const key = (k: string, code = k) => t.doc.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true, cancelable: true }));
let timers: Array<{ f: () => void; ms: number }>;

const realTimeout = globalThis.setTimeout;
afterEach(() => { (globalThis as any).setTimeout = realTimeout; });
beforeEach(async () => {
  successDelay.ms = 5; sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; seen = []; timers = [];
  sim.onLoad = (doc) => doc.addEventListener('click', () => { doc.getElementById('status')!.textContent = 'Joined call with Mom.'; });
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { seen.push(m); if (m.type !== 'choice') return false; bg.handle(m, s).then(send); return true; });
  await saveJob(job);
  t = await sim.open(A);
  const real = globalThis.setTimeout.bind(globalThis);
  const spy = ((f: () => void, ms?: number, ...a: any[]) => { if (ms === 15000) { timers.push({ f, ms }); return 0 as any; } return (real as any)(f, ms, ...a); }) as any;
  (globalThis as any).setTimeout = spy;
});
const finish = async () => { expect((await bg.runJob(job, { tabId: t.id })).status).toBe('done'); await wait(); };

describe('proof card', () => {
  it('has a title, a green check line with quotes and one period, a big 1, the by-hand line and Close (no STOP)', async () => {
    await finish();
    const r = card()!;
    expect(r.querySelector('h2')!.textContent).toBe('Done: Call Mom');
    expect(r.querySelector('.check')!.textContent).toBe('✓ I checked: the page says "Joined call with Mom."');
    expect(r.textContent).not.toContain('..');
    expect(r.querySelector('hr.rule')).not.toBeNull();
    expect(r.querySelector('.big b')!.textContent).toBe('1');
    expect(r.querySelector('.big span')!.textContent).toBe('press');
    expect(r.querySelector('.quiet')!.textContent).toBe('By hand: about 2 presses');
    expect(Array.from(r.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Close']);
    expect(r.textContent).not.toContain('STOP');
    expect(r.querySelector('style')!.textContent).toMatch(/\.check \{[^}]*#1b3f31/);
    expect(r.querySelector('style')!.textContent).toMatch(/\.big b \{[^}]*40px[^}]*Newsreader[^}]*#2f5d4a/);
  });
  it('said once: spoken text unchanged', async () => {
    await finish();
    expect(sim.spoken.filter((s) => s.startsWith('Done: Call Mom')).length).toBe(1);
    expect(sim.spoken).toContain('Done: Call Mom. I checked: the page says Joined call with Mom..');
  });
  it('Close button closes it', async () => { await finish(); card()!.querySelector<HTMLButtonElement>('button.close')!.click(); expect(card()).toBeNull(); });
  it('Space closes it', async () => { await finish(); expect(card()).not.toBeNull(); key(' ', 'Space'); await wait(); expect(card()).toBeNull(); });
  it('Escape closes it', async () => { await finish(); key('Escape'); await wait(); expect(card()).toBeNull(); });
  it('closes itself after 15 seconds', async () => {
    await finish(); expect(timers.length).toBe(1);
    timers[0].f(); expect(card()).toBeNull();
  });
  it('the didn\'t-finish line quotes the text and keeps its choices and STOP', async () => {
    sim.onLoad = undefined; const { setSettings } = await import('./storage.js'); await setSettings({ successSecs: 0.2 });
    t = await sim.open(A);
    const run = bg.runJob(job, { tabId: t.id }); await wait(500);
    const c = seen.find((m) => m.type === 'choices');
    expect(c.reason).toBe('Call Mom didn\'t finish. The page still doesn\'t say "Joined call with Mom."');
    await sim.chrome.runtime.sendMessage({ type: 'choice', id: 'stop' }).catch(() => {}); void run;
  });
  it('the side panel line quotes the text with one period', async () => {
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    sim.chrome.runtime.sendMessage({ type: 'success-guess', text: 'Joined call with Mom.' }); await wait();
    expect(document.querySelector('#success-line')!.textContent).toBe('Success looks like: the page says "Joined call with Mom."');
  });
  it('Fixed under a second says checked again, OK', async () => {
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    sim.chrome.runtime.sendMessage({ type: 'fix-done', ok: true, seconds: 0 }); await wait();
    expect(document.querySelector('#fix-state')!.textContent).toBe('Fixed · checked again, OK');
    sim.chrome.runtime.sendMessage({ type: 'fix-done', ok: true, seconds: 3 }); await wait();
    expect(document.querySelector('#fix-state')!.textContent).toBe('Fixed · took 3 s');
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { setSettings } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/';
const pages = { [A]: '<button>One</button><button>Three</button>' };
const st = (n: number, name: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url: A }, expect: {} });
const job = (names: string[]): Skill => ({ version: 1, id: 'j', name: 'Call Mom', spokenLabel: 'Call Mom', kind: 'screen', steps: names.map((n, i) => st(i + 1, n)) });
let sim: Sim; let bg: ReturnType<typeof createBg>; let fetchMock: ReturnType<typeof vi.fn>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const host = (t: any) => t.doc.getElementById('sio-overlay');
const options = (t: any) => Array.from(host(t)?.shadowRoot?.querySelectorAll('[role=option]') ?? []).map((e: any) => e.textContent);
const space = (t: any) => t.doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
async function untilChoices(t: any) { for (let i = 0; i < 100 && options(t).length === 0; i++) await wait(10); }

beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type !== 'choice' && m.type !== 'stop') return false; bg.handle(m, s).then(send); return true; });
  fetchMock = vi.fn().mockResolvedValue({ ok: true }); (globalThis as any).fetch = fetchMock;
});
afterEach(() => vi.useRealTimers());

describe('when a step fails', () => {
  it('shows and speaks three choices; Skip is left out on the last step', async () => {
    const t = await sim.open(A);
    const run = bg.runJob(job(['One', 'Missing', 'Three']), { tabId: t.id });
    await untilChoices(t);
    expect(options(t)).toEqual(['Try again', 'Skip this step', 'Tell my helper']);
    expect(sim.spoken.join(' ')).toContain("I can't find Missing. Choose: Try again, Skip this step, Tell my helper.");
    await bg.handle({ type: 'choice', id: 'tell' }, {}); await run;

    const t2 = await sim.open(A);
    const run2 = bg.runJob(job(['One', 'Missing']), { tabId: t2.id });
    await untilChoices(t2);
    expect(options(t2)).toEqual(['Try again', 'Tell my helper']);
    await bg.handle({ type: 'choice', id: 'tell' }, {}); await run2;
  });
  it('Try again, picked with the switch, runs the failed step again', async () => {
    const t = await sim.open(A);
    const run = bg.runJob(job(['One', 'Missing', 'Three']), { tabId: t.id });
    await untilChoices(t);
    t.doc.body.insertAdjacentHTML('beforeend', '<button>Missing</button>');
    space(t); expect(host(t).shadowRoot.querySelector('li.lit').textContent).toBe('Try again');
    space(t);
    const out = await run;
    expect(out.status).toBe('done');
    expect(sim.clicks).toEqual(['One', 'Missing', 'Three']);
  });
  it('Skip this step goes on with the next step', async () => {
    const t = await sim.open(A);
    const run = bg.runJob(job(['One', 'Missing', 'Three']), { tabId: t.id });
    await untilChoices(t);
    await bg.handle({ type: 'choice', id: 'skip' }, {});
    expect((await run).status).toBe('done');
    expect(sim.clicks).toEqual(['One', 'Three']);
  });
  it('Tell my helper (third item, by switch) shows a notification and sends nothing off the computer without a topic', async () => {
    const t = await sim.open(A);
    const run = bg.runJob(job(['One', 'Missing', 'Three']), { tabId: t.id });
    await untilChoices(t);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    space(t); vi.advanceTimersByTime(2000); vi.advanceTimersByTime(2000);
    expect(host(t).shadowRoot.querySelector('li.lit').textContent).toBe('Tell my helper');
    space(t); vi.useRealTimers();
    const out = await run;
    expect(out).toMatchObject({ status: 'failed', reason: "I can't find Missing." });
    expect(sim.chrome._notes).toHaveLength(1);
    expect(sim.chrome._notes[0][1]).toMatchObject({ type: 'basic', message: "Call Mom: I can't find Missing." });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('with a topic set it also posts the job name and reason, and nothing else, to ntfy.sh', async () => {
    await setSettings({ ntfyTopic: 'mom-helper-7' });
    const t = await sim.open(A);
    const run = bg.runJob(job(['Missing', 'Three']), { tabId: t.id });
    await untilChoices(t);
    await bg.handle({ type: 'choice', id: 'tell' }, {}); await run;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://ntfy.sh/mom-helper-7');
    expect(init).toEqual({ method: 'POST', body: "Call Mom: I can't find Missing.", signal: expect.any(AbortSignal) });
  });
  it('ignores a topic with odd characters', async () => {
    await setSettings({ ntfyTopic: 'a/b?x=1' });
    const t = await sim.open(A);
    const run = bg.runJob(job(['Missing']), { tabId: t.id });
    await untilChoices(t);
    await bg.handle({ type: 'choice', id: 'tell' }, {}); await run;
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('the settings panel explains the phone alert', async () => {
    const { mountPanel } = await import('./panel.js');
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document);
    const help = document.querySelector('#topic-help')!.textContent!;
    expect(help).toMatch(/Off by default/); expect(help).toMatch(/ntfy\.sh/); expect(help).toMatch(/job name and the reason/);
  });
});

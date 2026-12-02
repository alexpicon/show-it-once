// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { successDelay } from './content-core.js';
import { getChecks, listJobs } from './storage.js';
import { mountPanel } from './panel.js';
import { chooseSuggestion, collectCandidates, logicPick } from './suggest.js';

const A = 'https://call.test/';
const icon = (d: string) => `<svg viewBox="0 0 32 32"><path d="${d}"/></svg>`;
const make = (join: string) => `<button>${icon('M1 1h5')}Call Mom</button><button>${icon('M2 2h9')}${join}</button><button>${icon('M3 3h7')}Mute</button><button>Hang up</button>`;
const pages: Record<string, string> = { [A]: make('Join') };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const byText = (root: ParentNode, t: string) => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === t)!;

/** teach "Join" (and Mute after it) on the real page, so the steps carry what the controls looked like */
async function teach() {
  const t = await sim.open(A);
  await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
  byText(t.doc, 'Call Mom').click(); await wait(); byText(t.doc, 'Join').click(); await wait();
  const r = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Call Mom', by: 'Sam', finals: [1] });
  await sim.chrome.tabs.remove(t.id);
  return r.skill;
}
beforeEach(async () => {
  successDelay.ms = 5; pages[A] = make('Join'); sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (!['step-recorded', 'success-guess', 'teach-start', 'teach-save', 'teach-cancel', 'fix-start', 'fix-use', 'choice'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
});
afterEach(() => { delete (globalThis as any).LanguageModel; });

describe('the logic pick', () => {
  it('ranks the look-alike first: same role, icon and neighbours', async () => {
    const job = await teach();
    const old = job.steps[1];
    expect(old.expect).toMatchObject({ before: 'Call Mom', after: 'Mute', index: 2 });
    document.body.innerHTML = make('Answer');
    const c = collectCandidates(document, old);
    expect(c.length).toBeLessThanOrEqual(5);
    expect(c[0]).toMatchObject({ id: 'c1', name: 'Answer', role: 'button' });
    expect(c[0].why).toContain('Same icon');
    expect(logicPick(c)).toMatchObject({ id: 'c1', by: 'logic' });
    expect(c.map((x) => x.name)).not.toContain('Join');
  });
});

describe('Chrome built-in AI, panel only', () => {
  const cands = () => { document.body.innerHTML = make('Answer'); return collectCandidates(document, { id: 's', action: 'click', params: { role: 'button', name: 'Join' }, expect: { icon: 'x', before: 'Call Mom', after: 'Mute', index: 2 } }); };
  const old = { name: 'Join', role: 'button', traits: {} };
  const fakeLm = (answer: unknown, availability = 'available') => {
    const prompt = vi.fn().mockResolvedValue(typeof answer === 'string' ? answer : JSON.stringify(answer));
    const create = vi.fn().mockResolvedValue({ prompt, destroy: vi.fn() });
    return { lm: { availability: vi.fn().mockResolvedValue(availability), create }, prompt, create };
  };
  it('AI pick accepted when its id is a candidate; asks with a JSON schema', async () => {
    const c = cands(); const other = c[c.length - 1];
    const f = fakeLm({ id: other.id, reasons: ['a', 'b', 'c', 'd'] });
    const p = await chooseSuggestion(old, c, { lm: f.lm });
    expect(p).toEqual({ id: other.id, reasons: ['a', 'b', 'c'], by: 'ai' });
    expect(f.prompt.mock.calls[0][1].responseConstraint).toMatchObject({ type: 'object', required: ['id', 'reasons'] });
  });
  it('an AI answer with an unknown id falls back to the logic pick', async () => {
    const c = cands();
    for (const bad of [{ id: 'zzz', reasons: ['x'] }, 'not json', { reasons: [] }]) {
      const p = await chooseSuggestion(old, c, { lm: fakeLm(bad).lm });
      expect(p).toMatchObject({ id: logicPick(c)!.id, by: 'logic' });
    }
  });
  it('no AI (missing, unavailable or failing) uses the logic pick; a downloadable model is created inside the call', async () => {
    const c = cands(); const logic = logicPick(c)!.id;
    expect(await chooseSuggestion(old, c, { lm: undefined })).toMatchObject({ id: logic, by: 'logic' });
    const un = fakeLm({}, 'unavailable');
    expect(await chooseSuggestion(old, c, { lm: un.lm })).toMatchObject({ id: logic, by: 'logic' });
    expect(un.create).not.toHaveBeenCalled();
    const dl = fakeLm({ id: c[1].id, reasons: ['r'] }, 'downloadable');
    expect(await chooseSuggestion(old, c, { lm: dl.lm })).toMatchObject({ id: c[1].id, by: 'ai' });
    expect(dl.create).toHaveBeenCalled();
    const boom = { availability: async () => { throw new Error('no'); } };
    expect(await chooseSuggestion(old, c, { lm: boom })).toMatchObject({ by: 'logic' });
  });
});

describe('the suggestion card and Use', () => {
  async function broken() {
    const job = await teach();
    pages[A] = make('Answer');
    await bg.checkJob(job);
    sim.chrome._notes.length = 0; sim.clicks.length = 0;
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    return job;
  }
  it('stores the top 5 with the failed check and words the helper alert with the suggestion', async () => {
    const job = await teach(); pages[A] = make('Answer');
    await bg.checkJob(job);
    const c = (await getChecks())[job.id];
    expect(c.ok).toBe(false);
    expect(c.candidates!.length).toBeGreaterThan(0); expect(c.candidates!.length).toBeLessThanOrEqual(5);
    expect(sim.chrome._notes.map((n: any) => n[1].message)).toEqual(['Call Mom broke: Join is now Answer? Fix it in one tap.']);
  });
  it('a run that cannot find the step keeps the look-alikes and tells the helper what looks new', async () => {
    const job = await teach(); pages[A] = make('Answer');
    const t = await sim.open(A);
    const run = bg.runJob(job, { tabId: t.id });
    await wait(150);
    await sim.chrome.runtime.sendMessage({ type: 'choice', id: 'tell' });
    expect((await run).status).toBe('failed');
    expect(sim.chrome._notes.map((n: any) => n[1].message)).toEqual(['Call Mom broke: Join is now Answer? Fix it in one tap.']);
    expect((await getChecks())[job.id].candidates![0].name).toBe('Answer');
  });
  it('shows "Best guess" with reasons; Use replaces only that step, keeps final and url, re-rehearses, shows green done', async () => {
    const job = await broken();
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(80);
    const card = q('#suggest');
    expect(card.hidden).toBe(false);
    expect(card.textContent).toContain('Best guess');
    expect(card.textContent).toContain('Join is gone. I think Answer is the same button.');
    expect(card.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(card.querySelectorAll('li').length).toBeLessThanOrEqual(3);
    expect(card.textContent).toContain('Suggested by matching place, icon and order.');
    expect(sim.clicks).toEqual([]);                         // nothing pressed by the suggestion
    byText(card, 'Use Answer').click(); await wait(250);
    const after = (await listJobs())[0];
    expect(after.steps[0]).toEqual(job.steps[0]);           // the other step is untouched
    expect(after.steps[1]).toMatchObject({ id: job.steps[1].id, final: true, action: 'click', params: { name: 'Answer', role: 'button', url: A }, expect: { name: 'Answer' } });
    expect(after.steps).toHaveLength(2);
    expect((await getChecks())[job.id].ok).toBe(true);
    expect(q('#fix-state').textContent).toMatch(/^Fixed · (took \d+ s|checked again, OK)$/);
    expect(sim.clicks).not.toContain('Answer');             // the final step is never pressed
  });
  it('with Chrome AI present, the card says so; "No, I\'ll show you" is the one-step re-teach', async () => {
    (globalThis as any).LanguageModel = { availability: async () => 'available', create: async () => ({ prompt: async () => JSON.stringify({ id: 'c1', reasons: ['Same icon', 'Same place'] }), destroy() {} }) };
    await broken();
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(80);
    const card = q('#suggest');
    expect(card.textContent).not.toContain('Best guess');
    expect(card.textContent).toContain("Suggested by Chrome's built-in AI, on this computer. Nothing is sent anywhere. Nothing is pressed until you choose.");
    expect(Array.from(card.querySelectorAll('li')).map((l) => l.textContent)).toEqual(['Same icon', 'Same place']);
    byText(card, "No, I'll show you").click(); await wait(100);
    expect(card.hidden).toBe(true);
    expect(q('#fix-state').textContent).toBe('Show me Join again');
  });
  it('a job with no look-alike goes straight to "show me"', async () => {
    const job = await teach(); pages[A] = '<p>Nothing</p>';
    await bg.checkJob(job);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(80);
    expect(q('#suggest').hidden).toBe(true);
  });
});

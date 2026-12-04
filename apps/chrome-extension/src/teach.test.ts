// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs } from './storage.js';

const A = 'https://shop.test/';
const B = 'https://shop.test/results';
const pages = {
  [A]: '<label for="q">Search</label><input id="q" type="search"><button data-go="' + B + '">Search</button><input type="password" aria-label="Password">',
  [B]: '<h1>Results</h1><button>Add to list</button>',
};
let sim: Sim; let bg: ReturnType<typeof createBg>; let lines: string[]; let notes: string[];
const settle = () => new Promise((r) => setTimeout(r, 20));

beforeEach(async () => {
  sim = makeSim(pages);
  (globalThis as any).chrome = sim.chrome;
  bg = createBg();
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type === 'teach-update' || m.type === 'note') return false;
    bg.handle(m, s).then(send); return true;
  });
  lines = []; notes = [];
  sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'teach-update') lines = m.lines; if (m.type === 'note') notes.push(m.text); return false; });
  await sim.open(A);
});
const type = (el: HTMLInputElement, v: string) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };

describe('teaching from the side panel', () => {
  it('lists steps in plain words and keeps the url, across a page load', async () => {
    expect(await sim.chrome.runtime.sendMessage({ type: 'teach-start' })).toEqual({ ok: true });
    const t = sim.tabs[0];
    type(t.doc.querySelector('#q')!, 'bake off');
    t.doc.querySelector<HTMLElement>('button')!.click();
    await settle();
    expect(lines).toEqual(["Typed 'bake off' in Search", 'Pressed Search']);
    t.doc.defaultView; // the page changed: teaching goes on there
    sim.tabs[0].doc.querySelector<HTMLElement>('button')!.click();
    await settle();
    expect(lines.at(-1)).toBe('Pressed Add to list');
    const r = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Find a recipe', by: '' });
    expect(r.ok).toBe(true);
    const [job] = await listJobs();
    expect(job.taught?.by).toBe('a helper');
    expect(job.steps.map((s) => s.params.url)).toEqual([A, A, B]);
    expect(job.steps.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
  });
  it("never records a password and says so", async () => {
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    const t = sim.tabs[0];
    const pw = t.doc.querySelector<HTMLInputElement>('input[type=password]')!;
    pw.click(); type(pw, 'hunter2');
    await settle();
    expect(notes).toContain("I don't record passwords.");
    expect(sim.spoken).toContain("I don't record passwords.");
    const r = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'x', by: 'Sam' });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(sim.chrome._store)).not.toContain('hunter2');
  });
  it('Cancel throws the recording away', async () => {
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    sim.tabs[0].doc.querySelector<HTMLElement>('#q')!.click();
    type(sim.tabs[0].doc.querySelector('#q')!, 'x');
    await settle();
    await sim.chrome.runtime.sendMessage({ type: 'teach-cancel' });
    expect(await listJobs()).toEqual([]);
    expect((await sim.chrome.runtime.sendMessage({ type: 'teach-state' })).teaching).toBe(false);
  });
  it('Taught by is kept when given; a name is required', async () => {
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    type(sim.tabs[0].doc.querySelector('#q')!, 'x'); await settle();
    expect((await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: '  ', by: 'Sam' })).ok).toBe(false);
  });
});

import { mountPanel } from './panel.js';
describe('the panel', () => {
  it('Teach, steps, Save with the default Taught by, and Cancel', async () => {
    document.body.innerHTML = '<main id="app"></main>';
    mountPanel(document);
    await settle();
    const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
    q('#teach').click(); await settle();
    expect(q('#teaching').hidden).toBe(false);
    expect(q<HTMLInputElement>('#by').value).toBe('a helper');
    type(sim.tabs[0].doc.querySelector('#q')!, 'bake off'); await settle();
    expect(q('#steps li').textContent).toBe("Typed 'bake off' in Search");
    q('#done').click(); q<HTMLInputElement>('#name').value = 'Recipe';
    q<HTMLFormElement>('#save').requestSubmit(); await settle();
    expect(q('#jobs').textContent).toContain('Recipe');
    expect(q('#jobs').textContent).toContain('Taught by a helper');
    q('#teach').click(); await settle();
    q('#cancel').click(); await settle();
    expect(q('#teaching').hidden).toBe(true);
    expect((await listJobs()).length).toBe(1);
  });
});

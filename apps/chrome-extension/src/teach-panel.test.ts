// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs } from './storage.js';
import { mountPanel } from './panel.js';

const A = 'https://call.test/';
const pages = { [A]: '<button>Contacts</button><button>Call</button>' };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const shown = (s: string) => { let e: HTMLElement | null = q(s); while (e) { if (e.hidden) return false; e = e.parentElement; } return true; };

beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type === 'teach-update' || m.type === 'note') return false; bg.handle(m, s).then(send); return true; });
});

describe('teach panel: two moments', () => {
  it('moment 1 shows only the recording, steps, Done and Cancel', async () => {
    const t = await sim.open(A);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(20);
    q('#teach').click(); await wait(20);
    expect(q('#teach-msg').textContent).toContain('Recording.');
    expect(q('#rec').textContent).toBe('Recording. Do it once on the page.');
    for (const id of ['#done', '#cancel-rec', '#rec', '#steps']) expect(shown(id)).toBe(true);
    for (const id of ['#save', '#name', '#success-text', '#jobs', '#settings', '#switchmode', '#check-now']) expect(shown(id)).toBe(false);
    expect(document.querySelectorAll('button[type=submit]').length).toBe(1);
    expect(shown('#save button[type=submit]')).toBe(false);
    for (const b of Array.from(t.doc.querySelectorAll('button'))) { b.click(); await wait(20); }
    expect(Array.from(document.querySelectorAll('#steps li')).length).toBe(2);
  });
  it('Done with no steps stays in moment 1 and says why', async () => {
    await sim.open(A);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(20);
    q('#teach').click(); await wait(20);
    q('#done').click(); await wait(20);
    expect(q('#teach-msg').textContent).toBe('No steps yet. Do the task on the page first.');
    expect(shown('#save')).toBe(false); expect(shown('#done')).toBe(true);
  });
  it('after Done: name focused, final in words, More options closed, Save saves', async () => {
    const t = await sim.open(A);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(20);
    q('#teach').click(); await wait(20);
    for (const b of Array.from(t.doc.querySelectorAll('button'))) { b.click(); await wait(20); }
    q('#done').click(); await wait(20);
    expect(q('#teach-msg').textContent).toBe('Done. Name your job.');
    expect(document.activeElement).toBe(q('#name'));
    expect(q<HTMLInputElement>('#by').value).toBe('a helper');
    expect(shown('#done')).toBe(false); expect(shown('#save')).toBe(true);
    const items = Array.from(document.querySelectorAll('#steps-named li'));
    expect(items.length).toBe(2);
    expect(items[0].textContent).not.toMatch(/final/i); expect(items[1].textContent).toMatch(/final/i);
    const more = q<HTMLDetailsElement>('#more'); expect(more.open).toBe(false);
    expect(more.querySelector('summary')!.textContent).toBe('More options');
    expect(more.contains(q('#success-text'))).toBe(true);
    expect(more.querySelectorAll('input[type=checkbox]').length).toBe(2);
    q<HTMLInputElement>('#name').value = 'Call'; q<HTMLFormElement>('#save').requestSubmit(); await wait(30);
    expect((await listJobs())[0].steps.map((s) => s.final === true)).toEqual([false, true]);
    expect(shown('#jobs')).toBe(true); expect(shown('#settings')).toBe(true);
  });
});

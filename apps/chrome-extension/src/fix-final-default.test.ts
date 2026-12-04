// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs } from './storage.js';
import { mountPanel } from './panel.js';
import { withFinal } from './rehearsal.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const pages = { [A]: '<button>Contacts</button><button>Call</button>' };
const st = (n: number, name: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url: A }, expect: {} });
const old: Skill = { version: 1, id: 'old', name: 'Old job', spokenLabel: 'Old job', kind: 'screen', steps: [st(1, 'Contacts'), st(2, 'Call')] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; });

describe('no final step', () => {
  it('withFinal marks only the last step, and leaves marked jobs alone', () => {
    expect(withFinal(old).steps.map((s) => s.final === true)).toEqual([false, true]);
    const marked = { ...old, steps: [{ ...old.steps[0], final: true }, old.steps[1]] };
    expect(withFinal(marked)).toBe(marked);
  });
  it('a rehearsal never presses the last step of a job with no final step', async () => {
    const out = await bg.rehearseJob(old);
    expect(out.status).toBe('ok');
    expect(sim.clicks).toEqual(['Contacts']);
  });
});

describe('side panel reopened mid-teach', () => {
  it('shows the steps again and the last one is saved final', async () => {
    sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
      if (m.type === 'teach-update' || m.type === 'note') return false;
      bg.handle(m, s).then(send); return true;
    });
    const t = await sim.open(A);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(20);
    q('#teach').click(); await wait(20);
    for (const b of Array.from(t.doc.querySelectorAll('button'))) { b.click(); await wait(20); }
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(30); // panel closed and opened again
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('#steps-final input[type=checkbox]'));
    expect(boxes.map((b) => b.checked)).toEqual([false, true]);
    q('#done').click(); q<HTMLInputElement>('#name').value = 'Call'; q<HTMLFormElement>('#save').requestSubmit(); await wait(30);
    expect((await listJobs())[0].steps.map((s) => s.final === true)).toEqual([false, true]);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { getChecks, listJobs, saveJob } from './storage.js';
import { mountPanel } from './panel.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const pages: Record<string, string> = { [A]: '' };
const set = (join: string) => { pages[A] = `<button>Contacts</button><button>${join}</button><button>Hang up</button>`; };
const st = (n: number, name: string, final?: boolean) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url: A }, expect: {}, ...(final ? { final } : {}) });
const job: Skill = { version: 1, id: 'j', name: 'Call Mom', spokenLabel: 'Call Mom', kind: 'screen', steps: [st(1, 'Contacts'), st(2, 'Join', true), st(3, 'Hang up')] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

beforeEach(async () => {
  set('Join'); sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (!['step-recorded', 'fix-start', 'teach-cancel', 'rehearse-all'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
  await saveJob(job);
  set('Answer');                        // the page changed: Join is now Answer
  await bg.checkJob(job);
  sim.chrome._notes.length = 0; sim.clicks.length = 0;
  document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
});

describe('fix one step', () => {
  it('a broken job has Fix it; a good job does not', async () => {
    expect(q('#jobs').textContent).toContain('Fix it');
    set('Join'); await bg.checkJob(job); await wait();
    expect(q('#jobs').textContent).not.toContain('Fix it');
  });
  it('runs the safe steps before, asks for just that step, replaces only it, re-rehearses, and says how long', async () => {
    const before = (await listJobs())[0];
    q<HTMLButtonElement>('#jobs button.primary').click();
    await wait(80);
    expect(sim.clicks).toEqual(['Contacts']);                 // safe steps before the broken one
    expect(q('#fix-state').textContent).toBe('Show me Join again');
    expect(sim.spoken).toContain('Show me Join again');
    const tab = sim.tabs.at(-1)!;
    expect(tab.active).toBe(true);
    Array.from(tab.doc.querySelectorAll('button')).find((b) => b.textContent === 'Answer')!.click();
    await wait(150);
    const after = (await listJobs())[0];
    expect(after.steps[0]).toEqual(before.steps[0]);          // others unchanged
    expect(after.steps[2]).toEqual(before.steps[2]);
    expect(after.steps[1]).toMatchObject({ id: 's2', final: true, params: { name: 'Answer', url: A } });
    expect(after.steps).toHaveLength(3);
    expect((await getChecks()).j.ok).toBe(true);
    expect(q('#fix-state').textContent).toMatch(/^Fixed · (took \d+ s|checked again, OK)$/);
    // helper's own press of Answer, then the re-rehearsal: safe steps pressed, the final step (Answer) not
    expect(sim.clicks).toEqual(['Contacts', 'Answer', 'Contacts', 'Hang up']);
  });
  it('only the first click is taken; Cancel changes nothing', async () => {
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(80);
    q<HTMLButtonElement>('#fix-cancel').click(); await wait();
    expect((await listJobs())[0]).toEqual(job);
    expect(q('#fix-state').textContent).toContain('cancelled');
  });
  it('says so when an earlier step is broken too, and opens nothing for teaching', async () => {
    pages[A] = '<button>Answer</button><button>Hang up</button>';   // Contacts is gone as well
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(80);
    expect(q('#fix-state').textContent).toBe("An earlier step is broken too. I can't find Contacts.");
    expect((await listJobs())[0]).toEqual(job);
  });
});

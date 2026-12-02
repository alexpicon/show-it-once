// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { successDelay } from './content-core.js';
import { listJobs, saveJob } from './storage.js';
import { mountPanel } from './panel.js';
import { focusOrder, pressesForStep } from './presses.js';
import { typingPresses } from '../../../skeleton/src/presses.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/';
// focus order of what a person can reach: Home 1, One 2, Two 3, Search 4 (the disabled and hidden ones do not count)
const page = '<a href="#">Home</a><button>One</button><button disabled>Off</button><div hidden><button>Hidden</button></div><button>Two</button><input aria-label="Search">';
const click = (name: string, id = 's1'): Step => ({ id, action: 'click', params: { role: 'button', name, url: A }, expect: {} });
const typeStep = (text: string): Step => ({ id: 's2', action: 'type', params: { role: 'textbox', name: 'Search', text, url: A }, expect: {} });
const pages: Record<string, string> = { [A]: page };
let sim: Sim; let bg: ReturnType<typeof createBg>; let seen: any[];
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  successDelay.ms = 5; sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; seen = [];
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    seen.push(m);
    if (!['step-recorded', 'success-guess', 'teach-start', 'teach-save'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('counting presses by hand', () => {
  it('a word on the row-column keyboard: cat = 8 + 5 + 8', () => {
    // c: row 3, col 3 -> 3+1+3+1; a: row 2, col 1 -> 2+1+1+1; t: row 1, col 5 -> 1+1+5+1
    expect(typingPresses('cat')).toBe(21);
    expect(typingPresses(' ')).toBe(4 + 1 + 1 + 1); // space: row 4, col 1
  });
  it('a click is its place in the focus order (visible, focusable only) plus 1', () => {
    document.body.innerHTML = page;
    expect(focusOrder(document).map((e) => e.textContent || e.getAttribute('aria-label'))).toEqual(['Home', 'One', 'Two', 'Search'].map((n) => (n === 'Search' ? 'Search' : n)));
    expect(pressesForStep(document, click('One'))).toBe(3);
    expect(pressesForStep(document, click('Two'))).toBe(4);
    expect(pressesForStep(document, typeStep('cat'))).toBe(21);
    expect(pressesForStep(document, click('Gone'))).toBeNull();
  });
  it('teaching stores byHand on the job: Two (3 + 1) and typing cat (21)', async () => {
    const t = await sim.open(A);
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    t.doc.querySelector<HTMLElement>('button:nth-of-type(3)')!.click(); await wait();
    const box = t.doc.querySelector('input')!; box.value = 'cat'; box.dispatchEvent(new Event('change', { bubbles: true })); await wait();
    await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Shop', by: 'Sam' });
    expect((await listJobs())[0].byHand).toBe(4 + 21);
  });
  it('a successful run refreshes byHand and the overlay adds the line; the job card says what it saves', async () => {
    const job: Skill = { version: 1, id: 'j', name: 'Shop', spokenLabel: 'Shop', kind: 'screen', byHand: 99, steps: [click('Two')] };
    await saveJob(job);
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    expect(document.querySelector('#jobs')!.textContent).toContain('Saves about 99 presses each time (1 press instead of 99).');
    const t = await sim.open(A);
    expect((await bg.runJob(job, { tabId: t.id })).status).toBe('done');
    expect((await listJobs())[0].byHand).toBe(4);
    expect(seen.find((m) => m.type === 'proof')).toBeUndefined(); // the proof goes to the page, not the panel
    await wait();
    expect(document.querySelector('#jobs')!.textContent).toContain('Saves about 4 presses each time (1 press instead of 4).');
    const card = t.doc.getElementById('sio-overlay')!.shadowRoot!.textContent;
    expect(card).toContain('Done: Shop');
    expect(card).toContain('1 press. By hand: about 4 presses.');
  });
  it('an old job without byHand shows no presses line', async () => {
    await saveJob({ version: 1, id: 'o', name: 'Old', spokenLabel: 'Old', kind: 'screen', steps: [click('Two')] });
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
    expect(document.querySelector('#jobs')!.textContent).not.toContain('Saves about');
  });
});

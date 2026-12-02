// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';

const A = 'https://shop.test/';
const MSG = "I didn't catch that. Reload the page and press Teach a job again.";
let dropSteps = false;
let sim: Sim; let bg: ReturnType<typeof createBg>; let notes: string[];
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => {
  sim = makeSim({ [A]: '<label for="q">Search</label><input id="q"><button>Go</button><button></button>' }); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.catchMs.value = 25; notes = []; dropSteps = false;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type === 'note') { notes.push(m.text); return false; }
    if (m.type !== 'step-recorded' && m.type !== 'teach-click') return false;
    if (dropSteps && m.type === 'step-recorded') return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('the first click must show up as a step within 2 seconds', () => {
  it('uses 2 seconds by default', () => { expect(createBg().catchMs.value).toBe(2000); });
  it('a recorded first click: no warning', async () => {
    const t = await sim.open(A); await bg.handle({ type: 'teach-start' });
    t.doc.querySelector('button')!.click(); await wait(60);
    expect(notes).toEqual([]);
  });
  it('a first click that never becomes a step: the panel is told', async () => {
    const t = await sim.open(A); await bg.handle({ type: 'teach-start' });
    dropSteps = true; // the page records, but its steps never reach the worker
    t.doc.querySelector('button')!.click(); await wait(80);
    expect(notes).toContain(MSG);
  });
  it('typing in a field or clicking an unnamed button does not warn', async () => {
    const t = await sim.open(A); await bg.handle({ type: 'teach-start' });
    t.doc.querySelector<HTMLElement>('#q')!.click(); t.doc.querySelectorAll('button')[1].click(); await wait(60);
    expect(notes).not.toContain(MSG);
  });
});

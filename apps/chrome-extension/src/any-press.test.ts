// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { mountPanel } from './panel.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/', B = 'https://shop.test/two', C = 'https://shop.test/three';
const pages = {
  [A]: `<button data-go="${B}">One</button>`,
  [B]: `<button data-go="${C}">Two</button>`,
  [C]: '<button>Three</button>',
};
const step = (n: number, name: string, url: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {} });
const job: Skill = { version: 1, id: 'j', name: 'Three pages', spokenLabel: 'Three pages', kind: 'screen', steps: [step(1, 'One', A), step(2, 'Two', B), step(3, 'Three', C)] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const press = (doc: Document, k: string) => { const e = new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true }); doc.body.dispatchEvent(e); return e; };

beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; sim.loadMs = 60;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type !== 'stop') return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('any press stops a running job', () => {
  for (const k of [' ', 'Escape']) {
    it(`${k === ' ' ? 'Space' : 'Escape'} on the page stops it at once`, async () => {
      const t = await sim.open(A);
      const run = bg.runJob(job, { tabId: t.id });
      await wait(20);
      expect(press(t.doc, k).defaultPrevented).toBe(true);
      const out = await run;
      expect(out.status).toBe('stopped');
      await wait(250);
      expect(sim.clicks).not.toContain('Three');
      expect(sim.clicks.length).toBeLessThan(3);
    });
  }
  it('also stops from the panel, and a press while idle does nothing', async () => {
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait(10);
    const t = await sim.open(A);
    expect(press(document, ' ').defaultPrevented).toBe(false);
    const run = bg.runJob(job, { tabId: t.id });
    await wait(20);
    expect(press(document, 'Escape').defaultPrevented).toBe(true);
    expect((await run).status).toBe('stopped');
  });
});

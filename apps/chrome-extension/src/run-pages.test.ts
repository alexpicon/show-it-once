// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/';
const B = 'https://shop.test/results';
const pages = {
  [A]: '<label for="q">Search</label><input id="q" type="search"><button data-go="' + B + '">Search</button>',
  [B]: '<h1>Results</h1><button>Add to list</button>',
};
const job = (urls: [string, string], second = 'Add to list'): Skill => ({
  version: 1, id: 'j', name: 'Find a recipe', spokenLabel: 'Find a recipe', kind: 'screen',
  steps: [
    { id: 's1', action: 'type', params: { role: 'searchbox', name: 'Search', text: 'bake off', url: urls[0] }, expect: {} },
    { id: 's2', action: 'click', params: { role: 'button', name: 'Search', url: urls[0] }, expect: {} },
    { id: 's3', action: 'click', params: { role: 'button', name: second, url: urls[1] }, expect: {} },
  ],
});
let sim: Sim; let bg: ReturnType<typeof createBg>;
beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; });

describe('running across pages', () => {
  it('reuses the tab on the start page, follows the navigation, runs the next step there', async () => {
    const t = await sim.open(A);
    const out = await bg.runJob(job([A, B]), { tabId: t.id });
    expect(out.status).toBe('done');
    expect(sim.tabs).toHaveLength(1);
    expect(t.url).toBe(B);
    expect(sim.clicks).toEqual(['Search', 'Add to list']);
    expect((sim.tabs[0].doc.querySelector('h1') as Element).textContent).toBe('Results');
    expect(out.log.map((l) => l.check)).toEqual(['ok', 'ok', 'ok']);
  });
  it('opens a tab when none is on the start page', async () => {
    const out = await bg.runJob(job([A, B]));
    expect(out.status).toBe('done');
    expect(sim.tabs).toHaveLength(1);
  });
  it('reuses a tab that is already on the page even if another tab started it', async () => {
    const other = await sim.open('https://other.test/');
    const mine = await sim.open(A);
    await bg.runJob(job([A, B]), { tabId: other.id });
    expect(sim.tabs.length).toBe(2);
    expect(mine.url).toBe(B);
    expect(other.url).toBe('https://other.test/');
  });
  it('waits for a slow page, and says why when a step cannot run', async () => {
    sim.loadMs = 30;
    const t = await sim.open('https://other.test/');
    const said: string[] = [];
    sim.chrome.runtime.onMessage.addListener((m: any) => { if (m.type === 'status') said.push(m.text); return false; });
    const run = bg.runJob(job([A, B], 'Buy now'), { tabId: t.id });
    await new Promise((r) => setTimeout(r, 300));
    await bg.handle({ type: 'choice', id: 'tell' });
    const out = await run;
    expect(out).toMatchObject({ status: 'failed', reason: "I can't find Buy now." });
    expect(sim.clicks).toEqual(['Search']);
    expect(said).toContain("I can't find Buy now.");
  });
});

import { mountPanel } from './panel.js';
import { saveJob } from './storage.js';
describe('the panel runs a job and shows its checks', () => {
  it('Run lists a check per step and STOP is there', async () => {
    document.body.innerHTML = '<main id="app"></main>';
    await sim.open(A);
    sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
      if (m.type !== 'run-job' && m.type !== 'stop') return false;
      bg.handle(m, s).then(send); return true;
    });
    await saveJob(job([A, B]));
    mountPanel(document);
    await new Promise((r) => setTimeout(r, 20));
    document.querySelector<HTMLElement>('#jobs button')!.click();
    await new Promise((r) => setTimeout(r, 300));
    expect(Array.from(document.querySelectorAll('#checks li')).map((l) => l.textContent)).toEqual([
      "✓ Checked: Typed 'bake off' in Search", '✓ Checked: Pressed Search', '✓ Checked: Pressed Add to list']);
    expect(document.querySelector('#run-status')!.textContent).toBe('Done.');
    expect(document.querySelector('#stop')).not.toBeNull();
  });
});

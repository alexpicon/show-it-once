// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { describeStep } from './describe.js';
import { listJobs } from './storage.js';

const HOME = 'https://www.youtube.com/', RESULTS = 'https://www.youtube.com/results?search_query=dont+stop+me+now', WATCH = 'https://www.youtube.com/watch?v=1';
const box = '<ytd-searchbox><yt-searchbox><div id="wrap"><form id="f" action="/results"><input id="q" name="search_query" placeholder="Search" autocomplete="off"></form><button id="icon"></button></div></yt-searchbox></ytd-searchbox>';
const pages: Record<string, string> = {
  [HOME]: box,
  [RESULTS]: `${box}<a href="${WATCH}" data-go="${WATCH}">Queen - Don't Stop Me Now (Official Video Remastered 4K) 3 minutes, 35 seconds</a>`,
  [WATCH]: '<p>Playing</p>',
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let sim: Sim; let bg: ReturnType<typeof createBg>;
beforeEach(() => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; bg.install();
  // the search form goes to the results page like the real site
  sim.onLoad = (doc) => doc.addEventListener('submit', (e) => { e.preventDefault(); setTimeout(() => void sim.navigate(sim.tabs[0].id, RESULTS), 0); });
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (!['step-recorded', 'teach-click', 'success-guess', 'note', 'hello'].includes(m.type)) return false; bg.handle(m, s).then(send); return true; });
});

describe('teach then replay on a YouTube-like page', () => {
  it('records type, Enter and the clean video link, then replays them', async () => {
    const t = await sim.open(HOME);
    await bg.handle({ type: 'teach-start' });
    const q = t.doc.querySelector<HTMLInputElement>('#q')!;
    t.doc.querySelector<HTMLElement>('#wrap')!.click(); q.click();
    q.value = 'dont stop me now'; q.dispatchEvent(new Event('input', { bubbles: true }));
    q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await sim.navigate(t.id, RESULTS);
    await wait(150);
    sim.tabs[0].doc.querySelector<HTMLElement>('a')!.click();
    await wait(100);
    const st = await bg.handle({ type: 'teach-state' });
    expect(st.lines).toEqual(["Typed 'dont stop me now' in Search", 'Pressed Enter in Search', "Pressed Queen - Don't Stop Me Now (Official Video Remastered 4K)"]);
    const saved = await bg.handle({ type: 'teach-save', name: 'Queen', by: 'me' });
    expect(saved.ok).toBe(true);
    const text = JSON.stringify(await listJobs());
    expect(text).toContain('"submit"');
    expect(text).not.toContain('3 minutes');
  });
  it('replays the steps', async () => {
    const t = await sim.open(HOME);
    const steps = [
      { id: 's1', action: 'type', params: { role: 'textbox', name: 'Search', text: 'dont stop me now', url: HOME }, expect: {} },
      { id: 's2', action: 'submit', params: { role: 'textbox', name: 'Search', url: HOME }, expect: {} },
      { id: 's3', action: 'click', params: { role: 'link', name: "Queen - Don't Stop Me Now (Official Video Remastered 4K)", url: RESULTS }, expect: {} },
    ];
    const out = await bg.runJob({ version: 1, id: 'q', name: 'Queen', spokenLabel: 'Queen', kind: 'screen', steps } as any, { tabId: t.id });
    await wait(50);
    expect(out.status).toBe('done');
    expect(sim.tabs[0].url).toBe(WATCH);
    expect(describeStep(steps[1])).toBe('Pressed Enter in Search');
  });
});

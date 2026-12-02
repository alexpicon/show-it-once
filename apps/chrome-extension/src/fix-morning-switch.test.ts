// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { mountPanel } from './panel.js';
import { mountDemoPage } from '../../screen-helper/src/index.js';

const html = readFileSync(resolve(process.cwd(), '../screen-helper/src/pages/video-call.html'), 'utf8');
const body = html.replace(/[\s\S]*<body>/, '').replace(/<script[\s\S]*/, '');
const A = 'http://localhost:5174/video-call.html';
const mem = new Map<string, string>();
const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

beforeEach(() => {
  mem.clear();
  sim = makeSim({ [A]: body }); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  (globalThis as any).fetch = vi.fn().mockResolvedValue({ ok: true });
  // every copy of the page runs the page's own script, as the real page does
  sim.onLoad = (doc) => mountDemoPage(doc, { storage });
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (!['step-recorded', 'teach-save', 'teach-start', 'rehearse-all', 'fix-start'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('"Check my jobs now" sees the demo page change', () => {
  it('Rename ticked: Broken since … · I can\'t find Join. and Fix it; unticked: OK', async () => {
    const t = await sim.open(A);
    await sim.chrome.runtime.sendMessage({ type: 'teach-start' });
    Array.from(t.doc.querySelectorAll('button')).find((b) => b.textContent === 'Join')!.click(); await wait();
    expect((await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Join the call', by: 'Sam' })).ok).toBe(true);
    await sim.chrome.tabs.remove(t.id);
    bg.install();
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();

    storage.setItem('sio-demo-rename', '1'); // ticked in some other copy of the page
    q('#check-now').click(); await wait(200);
    expect(q('#jobs').textContent).toMatch(/Broken since .* · I can't find Join\./);
    expect(q('#jobs').textContent).toContain('Fix it');

    storage.setItem('sio-demo-rename', '0');
    q('#check-now').click(); await wait(200);
    expect(q('#jobs').textContent).toMatch(/Checked today \d+:\d\d · OK/);
    expect(q('#jobs').textContent).not.toContain('Fix it');
  });
});

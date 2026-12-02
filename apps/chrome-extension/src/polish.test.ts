// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { saveJob } from './storage.js';
import { mountPanel } from './panel.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://a.test/';
const pages: Record<string, string> = { [A]: '<button>Join</button>' };
const job: Skill = { version: 1, id: 'j', name: 'Call', spokenLabel: 'Call', kind: 'screen', steps: [{ id: 's1', action: 'click', params: { role: 'button', name: 'Join', url: A }, expect: {} }] };
let sim: Sim; let bg: ReturnType<typeof createBg>;
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const css = readFileSync(resolve(process.cwd(), 'src/panel.css'), 'utf8');

beforeEach(async () => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (!['teach-start', 'teach-cancel', 'run-job', 'rehearse-all', 'fix-start', 'step-recorded'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
  await saveJob(job); await sim.open(A);
  document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();
});

describe('polish', () => {
  it('the done state is green, not the red recording style, and has its own colour', async () => {
    q('#fix-state').className = 'rec';
    sim.chrome.runtime.sendMessage({ type: 'fix-done', ok: true, seconds: 3 }); await wait();
    expect(q('#fix-state').textContent).toBe('Fixed · took 3 s');
    expect(q('#fix-state').classList.contains('good')).toBe(true);
    sim.chrome.runtime.sendMessage({ type: 'fix-done', ok: false, seconds: 3, reason: 'x' }); await wait();
    expect(q('#fix-state').classList.contains('good')).toBe(false);
    expect(css).toMatch(/\.rec\.good\s*\{[^}]*color: #1b3f31/);   // 10.3:1 on the page colour, 11.6:1 on white
  });
  it('a finished run is green too', async () => {
    sim.chrome.runtime.sendMessage({ type: 'run-end', status: 'done', reason: '', message: 'Done: Call. I checked: the page says Connected.' }); await wait();
    expect(q('#run-status').classList.contains('good')).toBe(true);
    sim.chrome.runtime.sendMessage({ type: 'run-end', status: 'stopped', reason: '' }); await wait();
    expect(q('#run-status').classList.contains('good')).toBe(false);
  });
  it('the teach line clears when the helper starts Run, Fix it, Check my jobs now or Teach', async () => {
    const line = q('#teach-msg');
    const starts: Array<() => void> = [
      () => q<HTMLButtonElement>('#jobs button').click(),
      () => q<HTMLButtonElement>('#check-now').click(),
    ];
    for (const go of starts) { line.textContent = 'Saved call mom.'; go(); expect(line.textContent).toBe(''); await wait(80); }
    line.textContent = 'Thrown away. Nothing was saved.'; q<HTMLButtonElement>('#teach').click(); expect(line.textContent).toBe('');
  });
  it('the teach line clears on Fix it', async () => {
    const { setCheck } = await import('./storage.js');
    await setCheck('j', { at: Date.now(), ok: false, reason: "I can't find Join.", stepId: 's1', since: Date.now() });
    await wait(); q('#teach-msg').textContent = 'Saved call mom.';
    q<HTMLButtonElement>('#jobs button.primary').click();
    expect(q('#teach-msg').textContent).toBe('');
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { getChecks, listJobs, setSettings } from './storage.js';
import { mountPanel } from './panel.js';

// The step 12 test page, as it is on disk. "Rename" changes only the word Join to Answer.
const html = readFileSync(resolve(process.cwd(), '../screen-helper/src/pages/video-call.html'), 'utf8');
const body = html.replace(/[\s\S]*<body>/, '').replace(/<script[\s\S]*/, '');
const renamed = body.replace('</svg>Join</button>', '</svg>Answer</button>');
const A = 'http://localhost:5174/video-call.html';
const pages: Record<string, string> = { [A]: body };
let sim: Sim; let bg: ReturnType<typeof createBg>; let fetchMock: ReturnType<typeof vi.fn>;
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const press = (doc: Document, name: string) => Array.from(doc.querySelectorAll('button')).find((b) => b.textContent === name)!.click();

beforeEach(() => {
  pages[A] = body; sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  fetchMock = vi.fn().mockResolvedValue({ ok: true }); (globalThis as any).fetch = fetchMock;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (!['step-recorded', 'fix-start', 'teach-cancel', 'teach-save', 'teach-start', 'rehearse-all'].includes(m.type)) return false;
    bg.handle(m, s).then(send); return true;
  });
});

describe('the demo: Rename breaks the morning check, Fix it re-teaches Answer', () => {
  it('goes from a good job to an alert to a fixed job', async () => {
    await setSettings({ ntfyTopic: 'mom-helper-7' });
    // teach "Join"
    const t = await sim.open(A);
    expect(await sim.chrome.runtime.sendMessage({ type: 'teach-start' })).toEqual({ ok: true });
    press(t.doc, 'Join'); await wait();
    const saved = await sim.chrome.runtime.sendMessage({ type: 'teach-save', name: 'Join the call', by: 'Sam', finals: undefined });
    expect(saved.ok).toBe(true);
    expect((await listJobs())[0].steps.map((s) => s.final)).toEqual([true]);
    await sim.chrome.tabs.remove(t.id);
    bg.install();
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await wait();

    // a good morning: the final step is found, never pressed
    sim.clicks.length = 0;
    sim.chrome._fireAlarm('sio-morning'); await wait(100);
    expect((await getChecks())[saved.skill.id].ok).toBe(true);
    expect(q('#jobs').textContent).toMatch(/Checked today \d+:\d\d · OK/);
    expect(sim.clicks).toEqual([]);
    expect(sim.chrome._notes).toHaveLength(0);

    // Rename on: the next morning check fails
    pages[A] = renamed;
    sim.chrome._fireAlarm('sio-morning'); await wait(100);
    expect(q('#jobs').textContent).toMatch(/Broken since today \d+:\d\d · I can't find Join\./);
    expect(sim.chrome._notes.map((n: any) => n[1].message)).toEqual(["Join the call broke: Join is now Answer? Fix it in one tap."]);
    expect(fetchMock).toHaveBeenCalledWith('https://ntfy.sh/mom-helper-7', { method: 'POST', body: 'Join the call broke: Join is now Answer? Fix it in one tap.', signal: expect.any(AbortSignal) });
    expect(sim.tabs).toHaveLength(0); // the background tab is closed

    // Fix it: show me Join again, press Answer
    q<HTMLButtonElement>('#jobs button.primary').click(); await wait(100);
    expect(q('#suggest').textContent).toContain('Join is gone. I think Answer is the same button.');
    Array.from(q('#suggest').querySelectorAll('button')).find((b) => b.textContent === "No, I'll show you")!.click(); await wait(100);
    expect(q('#fix-state').textContent).toBe('Show me Join again');
    press(sim.tabs.at(-1)!.doc, 'Answer'); await wait(200);
    expect(q('#fix-state').textContent).toMatch(/^Fixed · (took \d+ s|checked again, OK)$/);
    const [job] = await listJobs();
    expect(job.steps).toHaveLength(1);
    expect(job.steps[0]).toMatchObject({ final: true, params: { name: 'Answer' } });
    expect((await getChecks())[job.id].ok).toBe(true);
    expect(q('#jobs').textContent).toMatch(/Checked today \d+:\d\d · OK/);
    expect(q('#jobs').textContent).not.toContain('Fix it');
  });
});

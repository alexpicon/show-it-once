// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { makeSim } from './page-sim.js';
import { createBg } from './bg.js';
import { saveJob, getChecks } from './storage.js';
import { describeCheck } from './rehearsal.js';
import { TabAdapter } from './tab-adapter.js';
import { mountPanel } from './panel.js';

const A = 'https://call.test/';
const RAW = 'Frame with ID 0 is showing error page';
const PLAIN = "The page didn't load. Check the internet, then try again.";
const job = { version: 1 as const, id: 'a', name: 'call mom', spokenLabel: 'call mom', kind: 'screen' as const, steps: [{ id: 's1', action: 'click', params: { role: 'button', name: 'Join', url: A }, expect: {}, final: true }] };
const settle = () => new Promise((r) => setTimeout(r, 30));

describe('no raw Chrome text reaches the user', () => {
  it('the adapter turns a raw error into plain words and keeps the raw text in the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sim = makeSim({ [A]: '<button>Join</button>' }); (globalThis as any).chrome = sim.chrome;
    const ad = new TabAdapter({ sendToTab: async () => { throw new Error(RAW); } });
    await sim.open(A);
    await expect(ad.check(job.steps[0] as any)).rejects.toThrow(PLAIN);
    expect(warn.mock.calls.flat().join(' ')).toContain(RAW);
    warn.mockRestore();
  });
  it('a stored old check with raw text is shown plain on the job card', async () => {
    const at = new Date(2026, 0, 10, 7, 0).getTime();
    expect(describeCheck({ at, ok: false, reason: RAW, stepId: 's1', since: at }, new Date(2026, 0, 11, 9, 0))).toBe(`Broken since yesterday 7:00 · ${PLAIN}`);
  });
  it('morning check: stored reason, notification and ntfy are plain', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sim = makeSim({ [A]: '<button>Join</button>' }); (globalThis as any).chrome = sim.chrome;
    const bg = createBg(); bg.settleMs.value = 5;
    await saveJob(job);
    const real = sim.chrome.tabs.sendMessage;
    sim.chrome.tabs.sendMessage = async (id: number, m: any) => { if (m?.type === 'check') throw new Error(RAW); return real(id, m); };
    await bg.rehearseAll(); await settle();
    expect((await getChecks()).a.reason).toBe(PLAIN);
    expect(JSON.stringify(sim.chrome._notes)).not.toContain('Frame with ID');
    expect(JSON.stringify(sim.chrome._notes)).toContain(PLAIN);
    vi.restoreAllMocks();
  });
  it('the panel run and fix lines are plain, even if a raw reason arrives', async () => {
    const sim = makeSim({}); (globalThis as any).chrome = sim.chrome;
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document);
    const fire = (m: any) => sim.chrome.runtime.sendMessage(m);
    fire({ type: 'run-end', status: 'failed', reason: RAW }); fire({ type: 'fix-done', ok: false, reason: RAW }); fire({ type: 'check', result: RAW, text: 'x' });
    expect(document.body.textContent).not.toContain('Frame with ID');
    expect(document.body.textContent).toContain(PLAIN);
  });
  it('the overlay failure card and its speech are plain', async () => {
    const sim = makeSim({ [A]: '<button>One</button>' }); (globalThis as any).chrome = sim.chrome;
    const t = await sim.open(A);
    await t.core!.handle({ type: 'choices', reason: RAW, options: [{ id: 'retry', label: 'Try again' }] });
    const root = t.doc.getElementById('sio-overlay')!.shadowRoot!;
    expect(root.querySelector('.reason')!.textContent).toBe(PLAIN);
    expect(sim.spoken.join(' ')).not.toContain('Frame with ID');
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { saveJob, setSettings } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://watch.test/';
const pages: Record<string, string> = { [A]: '<button>Play</button>' };
const job = (id: string, name: string, btn: string): Skill => ({ version: 1, id, name, spokenLabel: name, kind: 'screen',
  steps: [{ id: 's1', action: 'click', params: { role: 'button', name: btn, url: A }, expect: {}, final: true }] });
let sim: Sim; let bg: ReturnType<typeof createBg>; let fetchMock: ReturnType<typeof vi.fn>; let runs: any[];
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const key = (doc: Document, k: string) => doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true }));
const shadow = (t: any) => t.doc.getElementById('sio-overlay')?.shadowRoot;

beforeEach(async () => {
  pages[A] = '<button>Play</button>';
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; runs = [];
  fetchMock = vi.fn().mockResolvedValue({ ok: true }); (globalThis as any).fetch = fetchMock;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type === 'run-job') runs.push(m);
    if (m.type !== 'broken-picked') return false;
    bg.handle(m, s).then(send); return true;
  });
  await saveJob(job('w', 'Watch my show', 'Play')); await saveJob(job('m', 'Music', 'Play'));
});

describe('tell the helper first', () => {
  it('a broken job gives a notification with the job and the reason, and no phone alert without a topic', async () => {
    pages[A] = '<button>Resume</button>';
    await bg.rehearseAll();
    const msgs = sim.chrome._notes.map((n: any) => n[1].message);
    expect(msgs).toEqual(["Watch my show broke: I can't find Play. Fix it?", "Music broke: I can't find Play. Fix it?"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('a good job tells nobody', async () => {
    await bg.rehearseAll();
    expect(sim.chrome._notes).toHaveLength(0);
  });
  it('with a topic the same text goes to ntfy', async () => {
    await setSettings({ ntfyTopic: 'mom-helper-7' });
    pages[A] = '<button>Resume</button>';
    await bg.checkJob(job('w', 'Watch my show', 'Play'));
    expect(fetchMock).toHaveBeenCalledWith('https://ntfy.sh/mom-helper-7', { method: 'POST', body: "Watch my show broke: I can't find Play. Fix it?", signal: expect.any(AbortSignal) });
  });
  it('the switch menu tags a broken job quietly, and picking it says so, tells the helper and does not run it', async () => {
    const t = await sim.open('https://other.test/');
    await sim.chrome.storage.local.set({ switchMode: true });
    pages[A] = '<button>Resume</button>';
    await bg.checkJob(job('w', 'Watch my show', 'Play'));
    sim.chrome._notes.length = 0;
    await wait();
    const items = Array.from(shadow(t).querySelectorAll('[role=option]')) as HTMLElement[];
    expect(items.map((i) => i.querySelector('.tag')?.textContent ?? '')).toEqual(['Needs a fix', '', '', '']);
    key(t.doc, ' ');             // starts the scan: first job lights up
    expect(shadow(t).querySelector('li.lit').textContent).toContain('Watch my show');
    key(t.doc, ' ');             // picks it
    await wait();
    expect(sim.spoken).toContain('This one needs a fix. I told your helper.');
    expect(runs).toHaveLength(0);
    expect(sim.chrome._notes).toHaveLength(1);
    expect(sim.chrome._notes[0][1].message).toContain('needs a fix');
    expect(t.doc.getElementById('sio-overlay')).not.toBeNull(); // menu is still there
  });
  it('a good job still runs when picked', async () => {
    const t = await sim.open('https://other.test/');
    await sim.chrome.storage.local.set({ switchMode: true }); await wait();
    key(t.doc, ' '); key(t.doc, ' '); await wait();
    expect(runs).toHaveLength(1);
  });
});

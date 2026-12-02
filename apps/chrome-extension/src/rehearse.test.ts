// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://watch.test/';
const B = 'https://watch.test/show';
const pages = {
  [A]: '<button data-go="' + B + '">Shows</button>',
  [B]: '<button>Watch my show</button><button>Play</button>',
};
const st = (n: number, name: string, url: string, final?: boolean) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {}, ...(final ? { final } : {}) });
const job: Skill = { version: 1, id: 'w', name: 'Watch my show', spokenLabel: 'Watch my show', kind: 'screen',
  steps: [st(1, 'Shows', A), st(2, 'Watch my show', B), st(3, 'Play', B, true)] };
let sim: Sim; let bg: ReturnType<typeof createBg>;

beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; });

describe('rehearsal in the extension', () => {
  it('opens a background tab, presses safe steps, never presses the final step, and closes the tab', async () => {
    const mine = await sim.open('https://mine.test/');
    const out = await bg.rehearseJob(job);
    expect(out.status).toBe('ok');
    expect(sim.clicks).toEqual(['Shows', 'Watch my show']);
    expect(sim.tabs.map((t) => t.id)).toEqual([mine.id]);
  });
  it('does not reuse the tab the person has open on the same page', async () => {
    const mine = await sim.open(A);
    await bg.rehearseJob(job);
    expect(mine.doc.querySelector('button')).toBeTruthy();
    expect(sim.tabs).toHaveLength(1);
    expect(sim.clicks).toEqual(['Shows', 'Watch my show']);
  });
  it('a missing final button is found, reported in plain words, and the tab is still closed', async () => {
    pages[B] = '<button>Watch my show</button><button>Resume</button>';
    const out = await bg.rehearseJob(job);
    expect(out).toMatchObject({ status: 'broken', stepIndex: 2, reason: "I can't find Play." });
    expect(sim.tabs).toHaveLength(0);
    pages[B] = '<button>Watch my show</button><button>Play</button>';
  });
  it('the message path works too', async () => {
    const { saveJob } = await import('./storage.js'); await saveJob(job);
    sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type !== 'rehearse-job') return false; bg.handle(m, s).then(send); return true; });
    expect((await sim.chrome.runtime.sendMessage({ type: 'rehearse-job', id: 'w' })).status).toBe('ok');
  });
});

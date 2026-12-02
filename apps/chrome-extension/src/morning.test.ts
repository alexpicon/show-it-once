// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { getChecks, saveJob, setSettings } from './storage.js';
import { nextRunAt, describeCheck } from './rehearsal.js';
import { mountPanel } from './panel.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://call.test/';
const pages: Record<string, string> = { [A]: '<button>Join</button><button>Leave</button>' };
const job = (id: string, name: string, btn: string): Skill => ({ version: 1, id, name, spokenLabel: name, kind: 'screen',
  steps: [{ id: 's1', action: 'click', params: { role: 'button', name: btn, url: A }, expect: {}, final: true }] });
let sim: Sim; let bg: ReturnType<typeof createBg>;
const settle = () => new Promise((r) => setTimeout(r, 30));

beforeEach(() => { pages[A] = '<button>Join</button><button>Leave</button>'; sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; });

describe('the time', () => {
  it('next run is 7:00 by default, today if still ahead, else tomorrow', () => {
    const d = (h: number, m = 0) => new Date(2026, 0, 10, h, m);
    expect(new Date(nextRunAt('07:00', d(6, 59))).getDate()).toBe(10);
    expect(new Date(nextRunAt('07:00', d(7, 0))).getDate()).toBe(11);
    expect(new Date(nextRunAt('21:30', d(8))).getHours()).toBe(21);
    expect(new Date(nextRunAt('nonsense', d(8))).getHours()).toBe(7);
  });
  it('says the last check in plain words', () => {
    const now = new Date(2026, 0, 10, 12, 0);
    const at = new Date(2026, 0, 10, 7, 0).getTime();
    expect(describeCheck({ at, ok: true, reason: '', stepId: '', since: at }, now)).toBe('Checked today 7:00 · OK');
    expect(describeCheck({ at, ok: false, reason: "I can't find Join.", stepId: 's1', since: at }, now)).toBe("Broken since today 7:00 · I can't find Join.");
    expect(describeCheck({ at, ok: true, reason: '', stepId: '', since: at }, new Date(2026, 0, 11, 9, 0))).toBe('Checked yesterday 7:00 · OK');
    expect(describeCheck(undefined, now)).toBe('Not checked yet');
  });
});

describe('every morning', () => {
  it('sets one daily alarm at 7:00, and moves it when the time changes', async () => {
    bg.install(); await settle();
    expect(sim.chrome._alarmInfo['sio-morning']).toMatchObject({ periodInMinutes: 1440 });
    expect(new Date(sim.chrome._alarmInfo['sio-morning'].when).getHours()).toBe(7);
    await setSettings({ rehearseAt: '09:15' }); await settle();
    const w = new Date(sim.chrome._alarmInfo['sio-morning'].when);
    expect([w.getHours(), w.getMinutes()]).toEqual([9, 15]);
  });
  it('the alarm rehearses every job and keeps each last check; a break keeps its first day', async () => {
    await saveJob(job('a', 'Video call', 'Join')); await saveJob(job('b', 'Hang up', 'Leave'));
    bg.install(); await settle();
    sim.chrome._fireAlarm('sio-morning'); await settle(); await settle();
    let c = await getChecks();
    expect(c.a.ok).toBe(true); expect(c.b.ok).toBe(true);
    expect(sim.clicks).toEqual([]); // both steps are final: nothing pressed
    pages[A] = '<button>Answer</button><button>Leave</button>';
    await bg.rehearseAll();
    c = await getChecks();
    expect(c.a).toMatchObject({ ok: false, reason: "I can't find Join.", stepId: 's1' });
    const since = c.a.since;
    await bg.rehearseAll();
    expect((await getChecks()).a.since).toBe(since);
    expect((await getChecks()).b.ok).toBe(true);
  });
  it('Check my jobs now rehearses at once and the panel shows the last check', async () => {
    await saveJob(job('a', 'Video call', 'Join'));
    sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type !== 'rehearse-all') return false; bg.handle(m, s).then(send); return true; });
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await settle();
    expect(document.querySelector('#jobs')!.textContent).toContain('Not checked yet');
    document.querySelector<HTMLButtonElement>('#check-now')!.click(); await settle(); await settle();
    expect(document.querySelector('#jobs')!.textContent).toMatch(/Checked today \d+:\d\d · OK/);
    pages[A] = '<button>Answer</button>';
    document.querySelector<HTMLButtonElement>('#check-now')!.click(); await settle(); await settle();
    expect(document.querySelector('#jobs')!.textContent).toMatch(/Broken since today \d+:\d\d · I can't find Join\./);
  });
  it('the time can be changed in Settings', async () => {
    document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await settle();
    const at = document.querySelector<HTMLInputElement>('#at')!;
    expect(at.value).toBe('07:00');
    at.value = '06:45'; at.dispatchEvent(new Event('change'));
    await settle();
    expect((await sim.chrome.storage.local.get('settings')).settings.rehearseAt).toBe('06:45');
  });
});

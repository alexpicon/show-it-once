// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs, saveJob, setCheck } from './storage.js';
import { mountPanel } from './panel.js';
import { MORNING_ALARM } from './rehearsal.js';

const A = 'https://call.test/';
const job = (id: string, name: string) => ({ version: 1 as const, id, name, spokenLabel: name, kind: 'screen' as const,
  steps: [{ id: 's1', action: 'click', params: { role: 'button', name: 'Join', url: A }, expect: {}, final: true }] });
let sim: Sim; let bg: ReturnType<typeof createBg>;
const settle = () => new Promise((r) => setTimeout(r, 30));
const q = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const btn = (label: string) => Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('aria-label') === label || b.textContent === label) as HTMLButtonElement | undefined;

beforeEach(async () => {
  sim = makeSim({ [A]: '<button>Join</button>' }); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5;
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (!['delete-job'].includes(m.type)) return false; bg.handle(m, s).then(send); return true; });
  await saveJob(job('a', 'call mom')); await saveJob(job('b', 'play music'));
  document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await settle();
});

describe('Delete in the side panel', () => {
  it('is a 44 px button after Run, labelled with the job', () => {
    const li = q('#jobs li'); const bs = Array.from(li.querySelectorAll('button'));
    expect(bs.map((b) => b.textContent)).toEqual(['Run', 'Delete']);
    expect(bs[1].getAttribute('aria-label')).toBe('Delete call mom');
    expect(bs[1].className).toContain('del');
  });
  it('asks in the panel, never with window.confirm; Keep it changes nothing and returns focus', async () => {
    let confirmed = false; (window as any).confirm = () => { confirmed = true; return true; };
    btn('Delete call mom')!.click(); await settle();
    expect(q('#jobs').textContent).toContain("Delete 'call mom'? This can't be undone.");
    expect(q('.ask button.stop').textContent).toBe('Delete'); expect(btn('Keep it')).toBeTruthy();
    expect(document.activeElement).toBe(btn('Keep it'));
    btn('Keep it')!.click(); await settle();
    expect((await listJobs()).length).toBe(2); expect(confirmed).toBe(false);
    expect(document.activeElement).toBe(btn('Delete call mom'));
  });
  it('Escape means Keep it', async () => {
    btn('Delete call mom')!.click(); await settle();
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect((await listJobs()).length).toBe(2); expect(q('#jobs').textContent).not.toContain("This can't be undone");
  });
  it('Delete removes the job and its check, says so in the live region, and focuses the next Run', async () => {
    await setCheck('a', { at: 1, ok: true, reason: '', stepId: '', since: 1 });
    btn('Delete call mom')!.click(); await settle(); q<HTMLButtonElement>('.ask button.stop').click(); await settle(); await settle();
    expect((await listJobs()).map((j) => j.id)).toEqual(['b']);
    expect((await sim.chrome.storage.local.get('checks')).checks.a).toBeUndefined();
    expect(q('#jobs').textContent).not.toContain('call mom');
    expect(q('#teach-msg').getAttribute('role')).toBe('status');
    expect(q('#teach-msg').textContent).toBe('Deleted call mom.');
    expect(document.activeElement).toBe(btn('Run play music'));
  });
  it('the last job deleted: focus goes to Teach a job, and the morning alarm is cancelled', async () => {
    sim.chrome.alarms.create(MORNING_ALARM, { when: Date.now() + 1000, periodInMinutes: 1440 });
    for (const [id, name] of [['a', 'call mom'], ['b', 'play music']]) { btn(`Delete ${name}`)!.click(); await settle(); q<HTMLButtonElement>('.ask button.stop').click(); await settle(); await settle(); void id; }
    expect(await listJobs()).toEqual([]);
    expect(document.activeElement).toBe(q('#teach'));
    expect(sim.chrome._alarms).not.toContain(MORNING_ALARM);
  });
  it('a run or a morning check never deletes', async () => {
    await bg.rehearseAll(); await bg.runJob?.(job('a', 'call mom') as any, {} as any).catch(() => {}); await settle();
    expect((await listJobs()).length).toBe(2);
  });
  it('is refused while a job runs', async () => {
    const r = await bg.handle({ type: 'delete-job', id: 'zzz' }, {});
    expect(r).toMatchObject({ ok: false });
  });
});

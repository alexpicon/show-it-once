import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { Speech } from '../../skeleton/src/speech.js';
import type { Step } from '../../skeleton/src/skill.js';
import { mountArmLive, type LiveArm } from './arm-live.js';
import { fakeSynth, key, memStorage } from './test-utils.js';

const steps: Step[] = [{ id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: {} }];

function fakeArm() {
  const calls: string[] = [];
  const arm: LiveArm & { calls: string[]; checkOk: boolean } = {
    calls, checkOk: true,
    async startTeaching() { calls.push('startTeaching'); },
    async record() { calls.push('record'); return steps; },
    async check() { calls.push('check'); return arm.checkOk ? { ok: true } : { ok: false, reason: "The medicine bottle isn't on its spot." }; },
    async run() { calls.push('run'); },
    async stop() { calls.push('stop'); },
  };
  return arm;
}
function boot(arm: LiveArm) {
  document.documentElement.innerHTML = readFileSync('arm.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  const { synth, spoken } = fakeSynth();
  const app = mountArmLive(document, { adapter: arm, speech: new Speech(synth), storage: memStorage(), dwellMs: 1000 });
  return { app, spoken };
}
const click = (id: string) => (document.getElementById(id) as HTMLElement).click();
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('live arm page', () => {
  it('teach start, stop, name, save puts the job on the menu', async () => {
    const arm = fakeArm(); const { app } = boot(arm);
    click('arm-teach'); await flush();
    expect(app.teaching).toBe(true);
    expect(document.getElementById('arm-teach')!.textContent).toBe('Stop teaching');
    click('arm-teach'); await flush();
    expect(arm.calls).toEqual(['startTeaching', 'record']);
    (document.getElementById('arm-name') as HTMLInputElement).value = 'Press clock';
    click('arm-save');
    expect(document.querySelector('[role="option"] .row-name')!.textContent).toBe('Press clock');
    expect(document.getElementById('status')!.textContent).toMatch(/Saved Press clock/);
  });

  it('picking the job runs it through the Engine: check, then run, then done', async () => {
    const arm = fakeArm(); const { spoken } = boot(arm);
    click('arm-teach'); await flush(); click('arm-teach'); await flush();
    (document.getElementById('arm-name') as HTMLInputElement).value = 'Press clock'; click('arm-save');
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(arm.calls.slice(2)).toEqual(['check', 'run']);
    expect(spoken.join('|')).toContain('Done. Press clock');
  });

  it('a failed check is spoken and the arm gets STOP, never run', async () => {
    const arm = fakeArm(); arm.checkOk = false; const { spoken } = boot(arm);
    click('arm-teach'); await flush(); click('arm-teach'); await flush();
    (document.getElementById('arm-name') as HTMLInputElement).value = 'Press clock'; click('arm-save');
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(arm.calls).not.toContain('run');
    expect(arm.calls).toContain('stop');
    expect(spoken).toContain("The medicine bottle isn't on its spot.");
  });

  it('STOP while idle still sends stop to the adapter', async () => {
    const arm = fakeArm(); boot(arm);
    key('Escape'); await flush();
    expect(arm.calls).toContain('stop');
    expect(arm.calls.filter((c) => c === 'stop').length).toBeGreaterThanOrEqual(2); // engine.stop() and adapter.stop()
  });

  it('STOP while teaching leaves teaching mode', async () => {
    const arm = fakeArm(); const { app } = boot(arm);
    click('arm-teach'); await flush();
    key('Escape'); await flush();
    expect(app.teaching).toBe(false);
    expect(document.getElementById('arm-teach')!.textContent).toBe('Start teaching');
  });

  it('page says STOP works when focused and keeps a hand on the power switch', () => {
    boot(fakeArm());
    expect(document.body.textContent).toContain('STOP works when this page is focused');
    expect(document.body.textContent).toContain('power switch');
  });
});

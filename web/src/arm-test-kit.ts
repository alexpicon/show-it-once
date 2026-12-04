import { readFileSync } from 'node:fs';
import { Speech } from '../../skeleton/src/speech.js';
import type { Skill, Step } from '../../skeleton/src/skill.js';
import { mountArmLive, type LiveArm, type ReadyAnswer } from './arm-live.js';
import { fakeSynth, memStorage } from './test-utils.js';

export const step: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: { mark: { w: 8, h: 8, data: 'AA==' } } };
export const AFTER = { w: 8, h: 8, data: 'AQID' };
export const job = (over: Partial<Skill> = {}): Skill => ({ version: 1, id: 'j1', name: 'Press clock', spokenLabel: 'Press clock', kind: 'arm', steps: [step], ...over });

/** A fake arm for the page tests. Never touches a socket, a port or a camera. */
export function fakeArm() {
  const calls: string[] = [];
  const ran: Step[] = [];
  const arm: LiveArm & Record<string, any> = {
    calls, ran, checkOk: true,
    readyAnswer: { ok: true, lines: ['The arm answers.', 'The camera works.'], summary: 'Ready', jobs: [] } as ReadyAnswer,
    async startTeaching() { calls.push('startTeaching'); },
    async record() { calls.push('record'); return [step]; },
    async check(s: Step) { calls.push('check'); return arm.checkOk || !s.expect.mark ? { ok: true } : { ok: false, reason: "The medicine bottle isn't on its spot." }; },
    async run(s: Step) { calls.push('run'); ran.push(s); },
    async stop() { calls.push('stop'); },
    stopFailedCb: null as null | ((r: string) => void),
    onStopFailed(cb: (r: string) => void) { arm.stopFailedCb = cb; },
    slowCalls: [] as boolean[],
    async setSlow(on: boolean) { arm.slowCalls.push(on); },
    saved: [] as any[], savedBoxes: { start: null, drop: null } as any,
    async picture() { calls.push('picture'); return { mime: 'image/png', w: 160, h: 120, data: 'AAAA' }; },
    async marks(set?: any) { if (set) { calls.push('marks:set'); arm.saved.push(set); arm.savedBoxes = { start: null, drop: null, ...arm.savedBoxes, ...set }; } return arm.savedBoxes; },
    after: null as any, proofAnswer: { skipped: false, ok: true } as any, proofCalls: [] as any[],
    note: null as any,
    takeNote() { const n = arm.note; arm.note = null; return n; },
    takeAfter() { const a = arm.after; arm.after = null; return a; },
    async proof(a: any) { calls.push('proof'); arm.proofCalls.push(a); return arm.proofAnswer; },
    async ready() { calls.push('ready'); return arm.readyAnswer; },
  };
  return arm;
}

export function bootArm(arm: LiveArm, opts: { skills?: Skill[]; storage?: Storage; fetch?: any; now?: () => Date; thumb?: (shot: any) => Promise<string | null> } = {}) {
  document.documentElement.innerHTML = readFileSync('arm.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  const { synth, spoken } = fakeSynth();
  const storage = opts.storage ?? memStorage();
  if (opts.skills) storage.setItem('sio.arm.live.v1', JSON.stringify(opts.skills));
  const app = mountArmLive(document, { adapter: arm, speech: new Speech(synth), storage, dwellMs: 1000, fetch: opts.fetch, now: opts.now, thumb: opts.thumb });
  return { app, spoken, storage };
}
export const click = (id: string) => (document.getElementById(id) as HTMLElement).click();
export const text = (id: string) => document.getElementById(id)!.textContent ?? '';
export const flush = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };

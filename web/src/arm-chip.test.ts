import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootArm, click, fakeArm, flush, job, text } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 0, 5, 12, 0, 0) }));
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const tick = async (ms: number) => { vi.advanceTimersByTime(ms); await flush(); };
const readies = (arm: any) => arm.calls.filter((c: string) => c === 'ready').length;
const OK = { ok: true, lines: ['The arm answers.'], summary: 'Ready', jobs: [] as any[] };
const BAD = { ok: false, lines: ["Not ready: The medicine bottle isn't on its spot."], summary: "Not ready: The medicine bottle isn't on its spot.", jobs: [] as any[] };
const READY = 'Ready · the medicine bottle is on its spot';
const DONE = 'Done · the medicine bottle is at the drop-off spot';

describe('live state chip', () => {
  it('idle and ok: green dot, Ready text', async () => {
    bootArm(fakeArm()); await flush();
    expect(text('hero-state')).toBe(READY);
    expect($('hero-dot').dataset.tone).toBe('green');
  });
  it('idle and not ok: red dot, Not ready with the reason', async () => {
    const arm = fakeArm(); arm.readyAnswer = BAD; bootArm(arm); await flush();
    expect(text('hero-state')).toBe("Not ready · The medicine bottle isn't on its spot.");
    expect($('hero-dot').dataset.tone).toBe('red');
  });
  it('checks every 2 seconds while idle and follows the answer', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    const n = readies(arm);
    await tick(1999); expect(readies(arm)).toBe(n);
    await tick(1); expect(readies(arm)).toBe(n + 1);
    arm.readyAnswer = BAD;
    await tick(2000); expect(readies(arm)).toBe(n + 2);
    expect(text('hero-state')).toContain('Not ready · ');
    expect($('hero-dot').dataset.tone).toBe('red');
    arm.readyAnswer = OK;
    await tick(2000);
    expect(text('hero-state')).toBe(READY); expect($('hero-dot').dataset.tone).toBe('green');
  });
  it('never overlaps: a slow check is not joined by another', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    let answer!: () => void;
    arm.ready = async () => { arm.calls.push('ready'); await new Promise<void>((r) => { answer = r; }); return OK; };
    const n = readies(arm);
    await tick(2000); await tick(2000); await tick(2000);
    expect(readies(arm)).toBe(n + 1);
    answer(); await flush();
    await tick(2000); expect(readies(arm)).toBe(n + 2);
  });
  it('is quiet: no speech; it clears a Needs a fix tag when the job passes, and never adds it', async () => {
    const arm = fakeArm(); arm.readyAnswer = { ...OK, jobs: [{ id: 'j1', ok: false, reason: 'It lost the bottle.' }] };
    const { spoken } = bootArm(arm, { skills: [job()] }); await flush();
    const tag = () => document.querySelector('#sio-list .row-tag')!.textContent;
    expect(tag()).toBe('Needs a fix');
    const said = spoken.length;
    arm.readyAnswer = OK;
    await tick(2000);
    expect(tag()).toBe('');                                    // a passing quiet check clears it
    expect(document.querySelector('#sio-list .row-sub')!.textContent).toBe('Taught on the real arm');
    expect(text('hero-state')).toBe(READY);
    expect(spoken.length).toBe(said);
    arm.readyAnswer = { ...OK, jobs: [{ id: 'j1', ok: false, reason: 'x' }] }; click('arm-check-btn'); await flush();
    arm.readyAnswer = OK; click('arm-check-btn'); await flush();
    expect(tag()).toBe('');
    arm.readyAnswer = { ...OK, jobs: [{ id: 'j1', ok: false, reason: 'x' }] };
    await tick(2000);
    expect(tag()).toBe('');                                    // nor adds it
  });
  it('a job tagged at connect is cleared by a passing quiet check and can then run', async () => {
    const arm = fakeArm(); arm.readyAnswer = { ...OK, jobs: [{ id: 'j1', ok: false, reason: "The medicine bottle isn't on its spot." }] };
    const { app } = bootArm(arm, { skills: [job()] }); await flush();
    const row = () => document.querySelector('#sio-list [data-skill-id]')!;
    expect(row().querySelector('.row-tag')!.textContent).toBe('Needs a fix');
    arm.readyAnswer = OK; await tick(2000);
    expect(row().querySelector('.row-tag')!.textContent).toBe('');
    expect(row().getAttribute('aria-label')).not.toMatch(/needs a fix/);
    arm.calls.length = 0; await app.run(job()); await flush();
    expect(arm.calls).toContain('run');
  });
  it('no checks while teaching', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('arm-teach'); await flush();
    const n = readies(arm);
    await tick(6000); expect(readies(arm)).toBe(n);
    click('arm-teach'); await flush();
    await tick(2000); expect(readies(arm)).toBe(n + 1);
  });
  it('a running job: amber dot, no checks, then Done holds until the bottle is back', async () => {
    const arm = fakeArm(); const { app } = bootArm(arm, { skills: [job()] }); await flush();
    let finish!: () => void;
    arm.run = async () => { arm.calls.push('run'); await new Promise<void>((r) => { finish = r; }); };
    const p = app.run(job()); await flush();
    expect(text('hero-state')).toBe('Running: Press clock');
    expect($('hero-dot').dataset.tone).toBe('amber');
    const n = readies(arm);
    await tick(6000); expect(readies(arm)).toBe(n);
    arm.readyAnswer = BAD;                                     // the bottle left its start spot
    finish(); await flush(); await p; await flush();
    expect(text('hero-state')).toBe(DONE); expect($('hero-dot').dataset.tone).toBe('green');
    await tick(2000); await tick(2000);
    expect(readies(arm)).toBeGreaterThan(n);
    expect(text('hero-state')).toBe(DONE);                     // still not back on its start spot
    arm.readyAnswer = OK;
    await tick(2000);
    expect(text('hero-state')).toBe(READY);
  });
  it('Done ends when the next run or teach starts', async () => {
    const arm = fakeArm(); arm.readyAnswer = BAD; const { app } = bootArm(arm, { skills: [job()] }); await flush();
    await app.run(job()); await flush();
    expect(text('hero-state')).toBe(DONE);
    click('arm-teach'); await flush();
    expect(text('hero-state')).not.toBe(DONE);
  });
  it('a long text is cut by the chip, the full text is in the live region', async () => {
    const reason = 'The medicine bottle is not on its spot and also the camera sees something else on the table.';
    const arm = fakeArm(); arm.readyAnswer = { ...BAD, summary: `Not ready: ${reason}` }; bootArm(arm); await flush();
    expect($('hero-state').title).toBe(`Not ready · ${reason}`);
    expect(document.querySelector('.sio-live')!.textContent).toContain(`Not ready · ${reason}`);
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.state-chip #hero-state[^}]*text-overflow: ellipsis/);
    expect(css).toMatch(/\.state-chip \{[^}]*max-width: /);
  });
  it('the chip is as wide as its text: fit-content, no fixed width', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const rule = css.match(/\.state-chip \{[^}]*\}/)![0];
    expect(rule).toMatch(/(^|[^-])width: fit-content/);
    expect(rule).not.toMatch(/(^|[^-])width: \d/);
    expect(rule).toMatch(/max-width: /);
  });
});

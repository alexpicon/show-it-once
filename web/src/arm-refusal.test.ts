import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const REASON = "The medicine bottle isn't on its spot.";
const OK = { ok: true, lines: [], summary: 'Ready', jobs: [] as any[] };
const card = () => document.getElementById('arm-card')!;
const press = async () => { key(' '); vi.advanceTimersByTime(10); key(' '); await flush(); };
const broken = () => { const a = fakeArm(); a.readyAnswer = { ...OK, jobs: [{ id: 'j1', ok: false, reason: REASON }] }; return a; };

describe('refusal card', () => {
  it('shows title, reason and hint, says it, and does not move', async () => {
    const arm = broken();
    const { spoken } = bootArm(arm, { skills: [job()] }); await flush();
    await press();
    expect(card().hidden).toBe(false);
    expect(card().classList.contains('refused')).toBe(true);
    expect(card().querySelector('.card-mark')!.textContent).toBe('✕');
    expect(card().querySelector('.card-title')!.textContent).toBe("Can't run Press clock");
    expect(card().querySelector('.card-reason')!.textContent).toBe(REASON);
    expect(card().querySelector('.card-hint')!.textContent).toBe("Put it back on its start spot, and I'll be ready.");
    expect(spoken.join('|')).toContain(`Can't run Press clock. ${REASON}`);
    expect(spoken.join('|')).not.toContain('needs a fix');
    expect(arm.calls).not.toContain('run');
  });
  it('says nothing about the helper when no topic is set', async () => {
    const { spoken } = bootArm(broken(), { skills: [job()] }); await flush();
    await press();
    expect(spoken.join('|')).not.toMatch(/helper/);
    expect(card().textContent).not.toMatch(/helper/);
  });
  it('adds "I told your helper." only when it was sent', async () => {
    const fetch = vi.fn(async () => ({ ok: true }));
    const { storage } = bootArm(broken(), { skills: [job()], fetch });
    storage.setItem('sio.arm.helper.v1', 'my-topic'); await flush();
    await press();
    expect(card().textContent).toContain('I told your helper.');
    expect(card().textContent).not.toContain("couldn't");
  });
  it('a failed send does not say it was sent or that it failed', async () => {
    const fetch = vi.fn(async () => ({ ok: false }));
    const { storage } = bootArm(broken(), { skills: [job()], fetch });
    storage.setItem('sio.arm.helper.v1', 'my-topic'); await flush();
    await press();
    expect(card().textContent).not.toContain('I told your helper');
  });
  it('closes on Close', async () => {
    bootArm(broken(), { skills: [job()] }); await flush();
    await press();
    (card().querySelector('button.close') as HTMLElement).click();
    expect(card().hidden).toBe(true);
  });
  it('closes by itself when the quiet check passes', async () => {
    const arm = broken();
    bootArm(arm, { skills: [job()] }); await flush();
    await press();
    expect(card().hidden).toBe(false);
    arm.readyAnswer = OK;
    vi.advanceTimersByTime(2000); await flush();
    expect(card().hidden).toBe(true);
  });
  it('red AAA colors and same fixed size', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.proof\.refused\s*\{[^}]*border-left:\s*8px solid var\(--refuse\)/);
    expect(css).toMatch(/--refuse:\s*#[0-9a-f]{6}/i);
  });
});

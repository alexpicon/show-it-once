import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { bootArm, click, fakeArm, flush, job } from './arm-test-kit.js';
import { HERO_EVERY_MS, stateChip } from './arm-hero.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const pics = (arm: any) => arm.calls.filter((c: string) => c === 'picture').length;
const tick = async (ms: number) => { vi.advanceTimersByTime(ms); await flush(); };

describe('hero camera', () => {
  it('shows the snapshot with both boxes, the LIVE chip and the state chip', async () => {
    const arm = fakeArm(); arm.savedBoxes = { start: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 }, drop: { x: 0.5, y: 0.5, w: 0.2, h: 0.2 } };
    bootArm(arm); await flush();
    expect($('hero').dataset.state).toBe('live');
    expect(($('hero-img') as HTMLImageElement).src).toContain('data:image/png;base64,AAAA');
    expect(($('hero-img') as HTMLImageElement).alt).toBe('Camera view of the table');
    expect($('hero-live').hidden).toBe(false);
    expect($('hero-live').textContent).toContain('LIVE CAMERA');
    expect($('hero-box-start').style.left).toBe('10%'); expect($('hero-box-drop').style.top).toBe('50%');
    expect($('hero-state').textContent).toBe('Ready · the medicine bottle is on its spot');
  });
  it('refreshes about 6 times a second while idle', async () => {
    expect(HERO_EVERY_MS).toBe(150);
    const arm = fakeArm(); bootArm(arm); await flush();
    const n = pics(arm);
    await tick(150); expect(pics(arm)).toBe(n + 1);
    await tick(150); expect(pics(arm)).toBe(n + 2);
    for (let i = 0; i < 6; i++) await tick(150);
    expect(pics(arm)).toBe(n + 8);
  });
  it('keeps the 3 second refresh under reduced motion', async () => {
    (window as any).matchMedia = (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} });
    try {
      const arm = fakeArm(); bootArm(arm); await flush();
      const n = pics(arm);
      await tick(2900); expect(pics(arm)).toBe(n);
      await tick(100); expect(pics(arm)).toBe(n + 1);
    } finally { delete (window as any).matchMedia; }
  });
  it('never has two picture requests in flight', async () => {
    const arm = fakeArm(); let open = 0, most = 0, started = 0; const release: Array<() => void> = [];
    arm.picture = async () => {
      started++; open++; most = Math.max(most, open);
      await new Promise<void>((r) => release.push(r));
      open--; return { mime: 'image/png', w: 160, h: 120, data: 'AAAA' };
    };
    bootArm(arm); await flush();
    await tick(1500); expect(started).toBe(1);               // the first is still waiting: no new request
    release.shift()!(); await flush();
    await tick(150); expect(started).toBe(2);                // next one only after it finished
    expect(most).toBe(1);
  });
  it('keeps refreshing while teaching at the idle rate, and after STOP', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('arm-teach'); await flush();
    const n = pics(arm);
    await tick(150); expect(pics(arm)).toBe(n + 1);
    await tick(150); expect(pics(arm)).toBe(n + 2);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await flush();
    const m = pics(arm);
    await tick(150); expect(pics(arm)).toBe(m + 1);
  });
  it('keeps refreshing while a run is going', async () => {
    const arm = fakeArm(); let done!: () => void;
    arm.run = async () => { arm.calls.push('run'); await new Promise<void>((r) => { done = r; }); };
    const { app } = bootArm(arm, { skills: [job()] }); await flush();
    const p = app.run(app.menu.scanner.items[0] as any); await flush();
    const n = pics(arm);
    await tick(150); await tick(150); await tick(150); expect(pics(arm)).toBe(n + 3);
    done(); await p;
  });
  it('keeps the calm rate while teaching under reduced motion', async () => {
    (window as any).matchMedia = (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} });
    try {
      const arm = fakeArm(); bootArm(arm); await flush();
      click('arm-teach'); await flush();
      const n = pics(arm);
      await tick(2900); expect(pics(arm)).toBe(n);
      await tick(100); expect(pics(arm)).toBe(n + 1);
    } finally { delete (window as any).matchMedia; }
  });
  it('pauses only while the Mark the spots dialog is open', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush();
    const n = pics(arm);
    await tick(3000); expect(pics(arm)).toBe(n);
    click('cam-close'); await flush();
    await tick(150); expect(pics(arm)).toBe(n + 1);
  });
  it('shows a plain dark panel with the same size when the camera is not available', async () => {
    const arm = fakeArm(); arm.picture = async () => { throw new Error("I can't see the camera."); };
    bootArm(arm); await flush();
    expect($('hero').dataset.state).toBe('off');
    expect($('hero-off').textContent).toBe("I can't see the camera.");
    expect($('hero-frame').hidden).toBe(true); expect($('hero-live').hidden).toBe(true);
    expect($('hero')).toBe(document.querySelector('.arm-left')!.firstElementChild);
  });
  it('state chip text', () => {
    expect(stateChip(null)).toBe('Not checked yet');
    expect(stateChip({ at: new Date(2026, 11, 3, 23, 58).getTime(), ok: true, reason: '', since: 0 })).toBe('Ready · the medicine bottle is on its spot');
    expect(stateChip({ at: 1, ok: false, reason: "The medicine bottle isn't on its spot.", since: 1 })).toBe("Not ready · The medicine bottle isn't on its spot.");
  });
});

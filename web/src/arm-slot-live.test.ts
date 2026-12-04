import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootArm, fakeArm, flush } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const css = readFileSync('src/styles.css', 'utf8');
const empty = () => document.querySelector('.proof-empty')!;
const boxes = { start: { x: 0.4, y: 0.4, w: 0.1, h: 0.1 }, drop: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } };

describe('result slot shows the two spots live', () => {
  it('tiles show crops after a hero picture, with outline, labels, alt and text', async () => {
    const arm = fakeArm(); arm.savedBoxes = boxes;
    bootArm(arm); await flush();
    const tiles = [...empty().querySelectorAll('.shot')];
    expect(tiles.map((t) => t.querySelector('b')!.textContent)).toEqual(['Start spot · now', 'Tray · now']);
    expect(tiles.map((t) => t.querySelector('img')!.alt)).toEqual(['The start spot now', 'The tray now']);
    expect(tiles.every((t) => t.querySelector('.spot-box'))).toBe(true);
    expect(empty().textContent).toContain('The arm watches both spots. After a run, the before and after pictures show here.');
    expect(empty().classList.contains('spots-live')).toBe(true);
    expect(css).toMatch(/\.proof-empty\.spots-live \.shot/);
    // the global .live rule (small red pulsing dot) must not match the filled slot
    expect(empty().classList.contains('live')).toBe(false);
    const sel = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(',')).map((x) => x.trim());
    expect(sel.filter((x) => /\.live\b(?!-)/.test(x) && !/\.proof-empty/.test(x))).toEqual(['.live', '.live']);
  });
  it('updates on the next picture, with no extra camera request', async () => {
    const arm = fakeArm(); arm.savedBoxes = boxes;
    let n = 0; arm.picture = async () => { arm.calls.push('picture'); return { mime: 'image/png', w: 160, h: 120, data: n++ ? 'BBBB' : 'AAAA' }; };
    bootArm(arm); await flush();
    const src = () => empty().querySelector('img')!.src;
    expect(src()).toContain('AAAA');
    const before = arm.calls.filter((c: string) => c === 'picture').length;
    await vi.advanceTimersByTimeAsync(200); await flush();
    expect(src()).toContain('BBBB');
    expect(arm.calls.filter((c: string) => c === 'picture').length - before).toBe(1);
  });
  it('falls back to empty dashed tiles with no picture or no spots', async () => {
    const arm = fakeArm(); arm.savedBoxes = boxes;
    arm.picture = async () => { throw new Error('no camera'); };
    bootArm(arm); await flush();
    expect(empty().classList.contains('spots-live')).toBe(false);
    expect([...empty().querySelectorAll('.shot b')].map((b) => b.textContent)).toEqual(['Before', 'After']);
    expect(empty().querySelector('img')).toBeNull();
    const arm2 = fakeArm();   // picture works, no spots saved
    bootArm(arm2); await flush();
    expect(empty().classList.contains('spots-live')).toBe(false);
    expect(empty().textContent).toContain('Your last run shows here');
  });
});

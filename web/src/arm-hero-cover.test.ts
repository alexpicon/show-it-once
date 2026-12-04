import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { bootArm, fakeArm, flush } from './arm-test-kit.js';
import { coverBox } from './arm-hero.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;

describe('hero shows the picture with object-fit: cover', () => {
  it('box math: a 16:9 picture in a 750x400 hero is cropped top and bottom', () => {
    const r = coverBox({ x: 0.1, y: 0.5, w: 0.2, h: 0.2 }, 1280, 720, 750, 400);
    expect(r.x).toBeCloseTo(0.1, 5); expect(r.w).toBeCloseTo(0.2, 5);
    expect(r.h).toBeCloseTo((0.2 * (750 * 720 / 1280)) / 400, 5);   // 21.09% of the hero
    expect(r.y).toBeCloseTo(0.5, 5);                                 // centered, the crop is symmetric
    const top = coverBox({ x: 0, y: 0, w: 1, h: 1 }, 1280, 720, 750, 400);
    expect(top.y).toBeLessThan(0); expect(top.h).toBeGreaterThan(1);
  });
  it('box math: a picture narrower than the hero is cropped left and right', () => {
    const r = coverBox({ x: 0.5, y: 0.25, w: 0.1, h: 0.5 }, 400, 400, 800, 400);
    expect(r.x).toBeCloseTo(0.5, 5); expect(r.w).toBeCloseTo(0.1, 5);
    expect(r.y).toBeCloseTo((-200 + 0.25 * 800) / 400, 5); expect(r.h).toBeCloseTo(1, 5);
  });
  it('the page places the boxes with that math and the image covers the hero', async () => {
    const arm = fakeArm(); arm.picture = async () => ({ mime: 'image/jpeg', w: 1280, h: 720, data: 'AAAA' });
    arm.savedBoxes = { start: { x: 0.1, y: 0.5, w: 0.2, h: 0.2 }, drop: null };
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 750 });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 });
    try {
      bootArm(arm); await flush();
      expect(parseFloat($('hero-box-start').style.height)).toBeCloseTo(21.09, 1);
    } finally {
      delete (HTMLElement.prototype as any).clientWidth; delete (HTMLElement.prototype as any).clientHeight;
    }
  });
  it('css: the frame fills the hero and the image uses object-fit: cover', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.hero-frame img\s*{[^}]*object-fit:\s*cover/);
    expect(css).toMatch(/\.hero-frame\s*{[^}]*inset:\s*0/);
  });
});

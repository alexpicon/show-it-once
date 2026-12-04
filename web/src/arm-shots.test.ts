import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';
import { AFTER, bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';
import { cropStyle } from './arm-crop.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const card = () => document.getElementById('arm-card')!;
const START = { x: 0.25, y: 0.5, w: 0.25, h: 0.25 }, DROP = { x: 0.5, y: 0.25, w: 0.25, h: 0.5 };

/** A fake arm whose pictures are numbered so the test can tell which one a tile shows. */
function armWithPictures() {
  const arm = fakeArm(); arm.savedBoxes = { start: START, drop: DROP };
  let n = 0;
  arm.picture = async () => { arm.calls.push('picture'); n++; return { mime: 'image/png', w: 400, h: 200, data: `P${String(n).padStart(3, '0')}` }; };
  return arm;
}

describe('cropStyle', () => {
  it('fills the tile and centers the box, for any picture and box', () => {
    const f = fc.float({ min: 0, max: 1, noNaN: true });
    fc.assert(fc.property(fc.integer({ min: 40, max: 2000 }), fc.integer({ min: 40, max: 2000 }), f, f, f, f, (W, H, a, b, c, d) => {
      const x = Math.min(a, 0.9), y = Math.min(b, 0.9), w = Math.max(0.05, Math.min(c, 1 - x)), h = Math.max(0.05, Math.min(d, 1 - y));
      fc.pre(x + w <= 1 && y + h <= 1);
      const r = cropStyle({ w: W, h: H }, { x, y, w, h }, 132);
      expect(r.left).toBeLessThanOrEqual(1e-6); expect(r.top).toBeLessThanOrEqual(1e-6);
      expect(r.left + r.width).toBeGreaterThanOrEqual(132 - 1e-6); expect(r.top + r.height).toBeGreaterThanOrEqual(132 - 1e-6);
      expect(r.left + (x + w / 2) * r.width).toBeCloseTo(66, 4);
      expect(r.top + (y + h / 2) * r.height).toBeCloseTo(66, 4);
      expect(r.width / r.height).toBeCloseTo(W / H, 6);   // never stretched
    }));
  });
});

describe('result card pictures', () => {
  it('Done card: Before is the start crop of the snapshot before the run, After the drop-off crop of the one after', async () => {
    const arm = armWithPictures();
    const { app } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    const first = arm.calls.filter((c: string) => c === 'picture').length;   // hero's own picture
    await app.run(app.menu.scanner.items[0] as any); await flush();
    expect(arm.calls.filter((c: string) => c === 'picture').length).toBe(first + 2);
    const imgs = [...card().querySelectorAll<HTMLImageElement>('.shot img')];
    expect(imgs.map((i) => i.alt)).toEqual(['Start spot before the run', 'Drop-off spot after the run']);
    expect(imgs[0].src).toContain(`P${String(first + 1).padStart(3, '0')}`);
    expect(imgs[1].src).toContain(`P${String(first + 2).padStart(3, '0')}`);
    const start = cropStyle({ w: 400, h: 200 }, START, 132);
    expect(imgs[0].style.width).toBe(`${start.width}px`); expect(imgs[0].style.left).toBe(`${start.left}px`);
    expect(card().querySelectorAll('.shot b')[0].textContent).toBe('Before');
    expect(card().querySelectorAll('.shot b')[1].textContent).toBe('After');
    expect(card().querySelector('.card-big')!.textContent).toContain('1 press');
    expect(card().querySelector('button.close')!.textContent).toBe('Close');
  });
  it('the didn\'t-finish card keeps its three choices and shows the same two pictures', async () => {
    const arm = armWithPictures(); arm.proofAnswer = { skipped: false, ok: false, reason: "The drop-off spot doesn't look right." };
    const { app } = bootArm(arm, { skills: [job({ after: AFTER })] }); await flush();
    await app.run(app.menu.scanner.items[0] as any); await flush();
    expect([...card().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Try again', 'Tell my helper', 'Stop']);
    expect(card().querySelectorAll('.shot img').length).toBe(2);
  });
  it('plain "No picture" tiles when the camera never answers; the card still shows', async () => {
    const arm = fakeArm(); arm.picture = async () => { throw new Error("I can't see the camera."); };
    const { app } = bootArm(arm, { skills: [job()] }); await flush();
    await app.run(app.menu.scanner.items[0] as any); await flush();
    expect(card().hidden).toBe(false);
    expect(card().querySelectorAll('.shot i').length).toBe(2);
    expect(card().querySelector('h2')!.textContent).toBe('Done: Press clock');
  });
  it('STOP while the first snapshot is being taken means the run never starts', async () => {
    const arm = armWithPictures(); const { app } = bootArm(arm, { skills: [job()] }); await flush();
    let release!: () => void;
    arm.picture = () => new Promise((res) => { release = () => res({ mime: 'image/png', w: 400, h: 200, data: 'AAAA' }); });
    const p = app.run(app.menu.scanner.items[0] as any); await flush();
    key('Escape'); await flush();
    release(); await p; await flush();
    expect(arm.ran).toEqual([]);
    expect(arm.calls).toContain('stop');
  });
});

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { boxFromPoints, moveCorner, startBox } from './arm-camera.js';
import { bootArm, click, fakeArm, flush, text } from './arm-test-kit.js';

const box = fc.record({ x: fc.double({ min: 0, max: 0.5, noNaN: true }), y: fc.double({ min: 0, max: 0.5, noNaN: true }), w: fc.double({ min: 0.05, max: 0.5, noNaN: true }), h: fc.double({ min: 0.05, max: 0.5, noNaN: true }) });
const inside = (b: { x: number; y: number; w: number; h: number }) => b.x >= 0 && b.y >= 0 && b.w >= 0.02 - 1e-9 && b.h >= 0.02 - 1e-9 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9;

describe('box maths', () => {
  it('a drag in any direction gives a box inside the picture', () => {
    fc.assert(fc.property(fc.double({ min: -0.5, max: 1.5, noNaN: true }), fc.double({ min: -0.5, max: 1.5, noNaN: true }), fc.double({ min: -0.5, max: 1.5, noNaN: true }), fc.double({ min: -0.5, max: 1.5, noNaN: true }), (a, b, c, d) => {
      const r = boxFromPoints({ x: a, y: b }, { x: c, y: d });
      return r === null || inside(r);
    }));
  });
  it('a tiny drag makes no box', () => expect(boxFromPoints({ x: 0.5, y: 0.5 }, { x: 0.505, y: 0.9 })).toBeNull());
  it('arrow moves keep the box inside the picture', () => {
    fc.assert(fc.property(box, fc.constantFrom('top-left', 'bottom-right'), fc.array(fc.tuple(fc.double({ min: -0.3, max: 0.3, noNaN: true }), fc.double({ min: -0.3, max: 0.3, noNaN: true })), { maxLength: 10 }), (b, c, moves) => {
      let cur = b; for (const [dx, dy] of moves) cur = moveCorner(cur, c as 'top-left', dx, dy);
      return inside(cur);
    }));
  });
});

describe('camera panel', () => {
  const rect = { left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON() {} };
  const drag = (stage: HTMLElement, from: [number, number], to: [number, number]) => {
    stage.getBoundingClientRect = () => rect as DOMRect;
    const ev = (t: string, p: [number, number]) => stage.dispatchEvent(new MouseEvent(t, { clientX: p[0], clientY: p[1], bubbles: true }));
    ev('pointerdown', from); ev('pointermove', to); ev('pointerup', to);
  };

  it('shows the picture, drags both boxes, saves them through the service', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush();
    expect(arm.calls).toContain('picture');
    expect((document.getElementById('cam-img') as HTMLImageElement).hidden).toBe(false);
    const stage = document.getElementById('cam-stage')!;
    drag(stage, [20, 50], [60, 90]);
    click('cam-pick-drop');
    drag(stage, [120, 50], [160, 90]);
    click('cam-save'); await flush();
    expect(arm.saved[0].start.w).toBeCloseTo(0.2); expect(arm.saved[0].start.h).toBeCloseTo(0.4); expect(arm.saved[0].start.x).toBeCloseTo(0.1);
    expect(arm.saved[0].drop.x).toBeCloseTo(0.6);
    expect(text('cam-status')).toMatch(/Saved the start spot and the drop-off spot/);
  });

  it('works with the keyboard: arrows, Next corner, Save', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush();
    const stage = document.getElementById('cam-stage')!;
    const press = (k: string, shiftKey = false) => stage.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true }));
    press('ArrowLeft', true); press('ArrowUp');          // top-left corner
    click('cam-next'); expect(text('cam-status')).toMatch(/bottom-right/);
    press('ArrowRight', true); press('ArrowDown', true); // bottom-right corner
    click('cam-save'); await flush();
    const b = arm.saved[0].start;
    expect(b.x).toBeCloseTo(0.35); expect(b.y).toBeCloseTo(0.39);
    expect(b.x + b.w).toBeCloseTo(0.65); expect(b.y + b.h).toBeCloseTo(0.65);
    expect(startBox().w).toBe(0.2);
  });

  it('Take a new picture asks again; Save with nothing drawn says so; a service error is spoken in the panel', async () => {
    const arm = fakeArm(); bootArm(arm); await flush(); arm.calls.length = 0; // the hero took its own picture first
    click('cam-open'); await flush(); click('cam-new'); await flush();
    expect(arm.calls.filter((c: string) => c === 'picture').length).toBe(2);
    click('cam-save'); await flush();
    expect(text('cam-status')).toBe('Draw the Start spot first.');
    arm.picture = async () => { throw new Error("I can't see the camera."); };
    click('cam-new'); await flush();
    expect(text('cam-status')).toBe("I can't see the camera.");
  });

  it('Save re-checks the arm', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush(); click('cam-next'); arm.calls.length = 0; click('cam-save'); await flush();
    expect(arm.calls).toEqual(['marks:set', 'ready']);
  });
});

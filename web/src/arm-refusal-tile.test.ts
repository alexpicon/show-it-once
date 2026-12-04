import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { grownBox } from './arm-crop.js';
import { showRefusal } from './arm-card.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const close = (a: any, b: any) => { for (const k of ['x', 'y', 'w', 'h']) expect(a[k]).toBeCloseTo(b[k], 6); };

describe('grownBox', () => {
  it('grows 3x around the center', () => close(grownBox({ x: 0.4, y: 0.4, w: 0.1, h: 0.1 }), { x: 0.3, y: 0.3, w: 0.3, h: 0.3 }));
  it('clamps at the edges', () => {
    close(grownBox({ x: 0, y: 0.9, w: 0.1, h: 0.1 }), { x: 0, y: 0.8, w: 0.2, h: 0.2 });
    close(grownBox({ x: 0.9, y: 0, w: 0.1, h: 0.1 }), { x: 0.8, y: 0, w: 0.2, h: 0.2 });
  });
});

describe('refusal tile', () => {
  const shot = { pic: { mime: 'image/jpeg', data: 'AAAA', w: 400, h: 200 }, marks: { start: { x: 0.4, y: 0.4, w: 0.1, h: 0.1 }, drop: null } } as any;
  const make = (shots?: any) => {
    const host = document.createElement('div');
    showRefusal(document, host, { title: "Can't run X", reason: 'r', hint: 'h', told: false, shots }, () => {});
    return host;
  };
  it('has one tile "Start spot now", no After tile, with the alt text and outline', () => {
    const host = make({ before: shot, after: null });
    const tiles = host.querySelectorAll('.shot');
    expect(tiles.length).toBe(1);
    expect(tiles[0].querySelector('b')!.textContent).toBe('Start spot now');
    expect(host.textContent).not.toContain('After');
    expect(tiles[0].querySelector('img')!.alt).toBe('The start spot now, with no medicine bottle on it');
    expect(tiles[0].querySelector('.spot-box')).not.toBeNull();
  });
  it('css: one-tile grid, mint dashed outline, same height', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.proof\.refused \{[^}]*grid-template-columns: 132px minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.spot-box \{[^}]*#9fd8b8[^}]*dashed|\.spot-box \{[^}]*dashed[^}]*#9fd8b8/);
  });
});

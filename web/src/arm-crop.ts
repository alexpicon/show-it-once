import type { Box } from '../../apps/arm-helper/src/protocol.js';
import type { Shot } from './arm-hero.js';

export interface CropStyle { width: number; height: number; left: number; top: number }

/**
 * Where to put the whole picture inside a `size` x `size` clipped tile so that the box
 * (fractions of the picture) fills the tile, centered, without stretching.
 */
export function cropStyle(pic: { w: number; h: number }, box: Box, size: number): CropStyle {
  const bw = box.w * pic.w, bh = box.h * pic.h;
  const scale = size / Math.min(bw, bh);
  return {
    width: pic.w * scale, height: pic.h * scale,
    left: -(box.x * pic.w * scale + (bw * scale - size) / 2),
    top: -(box.y * pic.h * scale + (bh * scale - size) / 2),
  };
}

export const TILE = 132;

/** A "Before" or "After" tile: the crop of one box, or a plain tile when there is no picture. */
export function cropTile(doc: Document, shot: Shot | null, spot: 'start' | 'drop', label: string, alt: string): HTMLElement {
  const tile = doc.createElement('div'); tile.className = 'shot';
  const box = shot?.marks[spot] ?? null;
  if (shot && box) {
    const img = doc.createElement('img');
    img.alt = alt;
    img.src = `data:${shot.pic.mime};base64,${shot.pic.data}`;
    const c = cropStyle(shot.pic, box, TILE);
    img.style.width = `${c.width}px`; img.style.height = `${c.height}px`; img.style.left = `${c.left}px`; img.style.top = `${c.top}px`;
    tile.append(img);
  } else {
    const none = doc.createElement('i'); none.textContent = 'No picture'; tile.append(none);
  }
  const b = doc.createElement('b'); b.textContent = label; tile.append(b);
  return tile;
}

/** The box grown to 3x its width and height around its center, cut to the picture. */
export function grownBox(b: Box): Box {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const x0 = Math.max(0, cx - b.w * 1.5), x1 = Math.min(1, cx + b.w * 1.5);
  const y0 = Math.max(0, cy - b.h * 1.5), y1 = Math.min(1, cy + b.h * 1.5);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The "Start spot now" tile: the start box with its surroundings, and the box outlined. */
export function contextTile(doc: Document, shot: Shot | null, label: string, alt: string, spot: 'start' | 'drop' = 'start'): HTMLElement {
  const tile = doc.createElement('div'); tile.className = 'shot';
  const box = shot?.marks[spot] ?? null;
  if (shot && box) {
    const img = doc.createElement('img');
    img.alt = alt;
    img.src = `data:${shot.pic.mime};base64,${shot.pic.data}`;
    const c = cropStyle(shot.pic, grownBox(box), TILE);
    img.style.width = `${c.width}px`; img.style.height = `${c.height}px`; img.style.left = `${c.left}px`; img.style.top = `${c.top}px`;
    const o = doc.createElement('span'); o.className = 'spot-box'; o.setAttribute('aria-hidden', 'true');
    o.style.left = `${c.left + box.x * c.width}px`; o.style.top = `${c.top + box.y * c.height}px`;
    o.style.width = `${box.w * c.width}px`; o.style.height = `${box.h * c.height}px`;
    tile.append(img, o);
  } else {
    const none = doc.createElement('i'); none.textContent = 'No picture'; tile.append(none);
  }
  const b = doc.createElement('b'); b.textContent = label; tile.append(b);
  return tile;
}

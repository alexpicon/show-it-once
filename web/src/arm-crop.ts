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

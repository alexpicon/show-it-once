import { THUMB_MAX_CHARS, isThumb } from '../../skeleton/src/skill.js';
import { cropStyle } from './arm-crop.js';
import type { Shot } from './arm-hero.js';

const SIZE = 96;

/**
 * A small JPEG of the start spot, cropped from the snapshot with the start box.
 * Null when there is no picture or box, no canvas, or it cannot be made under the size limit.
 */
export async function makeThumb(doc: Document, shot: Shot | null, waitMs = 3000): Promise<string | null> {
  const box = shot?.marks.start;
  if (!shot || !box) return null;
  const win = doc.defaultView!;
  const img = new win.Image();
  const loaded = new Promise<boolean>((res) => { img.onload = () => res(true); img.onerror = () => res(false); win.setTimeout(() => res(false), waitMs); });
  img.src = `data:${shot.pic.mime};base64,${shot.pic.data}`;
  if (!(await loaded)) return null;
  try {
    const canvas = doc.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const c = cropStyle(shot.pic, box, SIZE);
    ctx.drawImage(img, c.left, c.top, c.width, c.height);
    for (const q of [0.8, 0.6, 0.4, 0.2]) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (isThumb(url)) return url;
    }
  } catch { /* a blocked or unsupported canvas: no thumbnail */ }
  return null;
}
export { THUMB_MAX_CHARS };

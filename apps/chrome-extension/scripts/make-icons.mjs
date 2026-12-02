// Draws the clock-hand mark (circle, two hands) as PNGs, white on forest green. Run: npm run icons
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
function png(size) {
  const bg = [0x2f, 0x5d, 0x4a], fg = [255, 255, 255], S = 4, raw = Buffer.alloc(size * (size * 4 + 1));
  const sw = Math.max(1.5 / 32, 2 / size) / 2; // half stroke, in 32-grid units / 32
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let ink = 0, inside = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
        const rr = Math.min(u, 1 - u, v, 1 - v); const corner = 0.18;
        const cx = Math.max(corner - Math.min(u, 1 - u), 0), cy = Math.max(corner - Math.min(v, 1 - v), 0);
        if (Math.hypot(cx, cy) <= corner || rr >= corner) inside++;
        const d = Math.abs(Math.hypot(u - 0.5, v - 0.5) - 0.375);
        const h = Math.min(seg(u, v, 0.5, 0.5, 0.5, 0.25), seg(u, v, 0.5, 0.5, 0.656, 0.594));
        if (d <= sw || h <= sw) ink++;
      }
      const n = S * S, o = y * (size * 4 + 1) + 1 + x * 4, k = ink / n;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(bg[i] * (1 - k) + fg[i] * k);
      raw[o + 3] = Math.round((inside / n) * 255);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(new URL(`../public/icons/icon${s}.png`, import.meta.url), png(s));

import type { Box, Picture } from '../../apps/arm-helper/src/protocol.js';

export type Spot = 'start' | 'drop';
export type Corner = 'top-left' | 'bottom-right';
const MIN = 0.02;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** The box between two points (fractions of the picture), or null when it is too small to be on purpose. */
export function boxFromPoints(a: { x: number; y: number }, b: { x: number; y: number }): Box | null {
  const x1 = clamp(Math.min(a.x, b.x)), x2 = clamp(Math.max(a.x, b.x));
  const y1 = clamp(Math.min(a.y, b.y)), y2 = clamp(Math.max(a.y, b.y));
  return x2 - x1 < MIN || y2 - y1 < MIN ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
export const startBox = (): Box => ({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 });

/** Moves one corner; the other stays put. The box never leaves the picture or gets smaller than MIN. */
export function moveCorner(b: Box, corner: Corner, dx: number, dy: number): Box {
  let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
  if (corner === 'top-left') { x1 = clamp(x1 + dx, 0, x2 - MIN); y1 = clamp(y1 + dy, 0, y2 - MIN); }
  else { x2 = clamp(x2 + dx, x1 + MIN, 1); y2 = clamp(y2 + dy, y1 + MIN, 1); }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
const pct = (v: number) => Math.round(v * 100);
export const describeBox = (name: string, b: Box | undefined) =>
  b ? `${name}: left ${pct(b.x)} percent, top ${pct(b.y)} percent, width ${pct(b.w)} percent, height ${pct(b.h)} percent.` : `${name} is not set.`;

export interface CameraApi {
  picture(): Promise<Picture>;
  marks(set?: { start?: Box; drop?: Box }): Promise<{ start: Box | null; drop: Box | null }>;
}
const need = (doc: Document, id: string) => { const e = doc.getElementById(id); if (!e) throw new Error(`Missing #${id} in the page.`); return e; };

/** The "Set up the camera" panel: the picture, two boxes (drag, or arrow keys and Next corner), Save. */
export function mountCameraSetup(doc: Document, api: CameraApi, onSaved: () => void, announce: (text: string) => void = () => {}) {
  const open = need(doc, 'cam-open') as HTMLButtonElement;
  const panel = need(doc, 'cam-panel');
  const stage = need(doc, 'cam-stage');
  const img = need(doc, 'cam-img') as HTMLImageElement;
  const status = need(doc, 'cam-status');
  const pickBtn: Record<Spot, HTMLElement> = { start: need(doc, 'cam-pick-start'), drop: need(doc, 'cam-pick-drop') };
  const boxEl: Record<Spot, HTMLElement> = { start: need(doc, 'cam-box-start'), drop: need(doc, 'cam-box-drop') };
  const names: Record<Spot, string> = { start: 'Start spot', drop: 'Drop-off spot' };
  const boxes: Partial<Record<Spot, Box>> = {};
  let spot: Spot = 'start';
  let corner: Corner = 'top-left';
  let drag: { x: number; y: number } | null = null;

  // #cam-status is only text on screen. The page's one live region (the menu's) announces it.
  const tell = (t: string) => { status.textContent = t; announce(t); };
  const draw = () => {
    for (const s of ['start', 'drop'] as Spot[]) {
      const b = boxes[s], e = boxEl[s];
      e.hidden = !b;
      if (b) { e.style.left = `${b.x * 100}%`; e.style.top = `${b.y * 100}%`; e.style.width = `${b.w * 100}%`; e.style.height = `${b.h * 100}%`; }
      pickBtn[s].setAttribute('aria-pressed', String(s === spot));
    }
  };
  const point = (ev: MouseEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: r.width ? (ev.clientX - r.left) / r.width : 0, y: r.height ? (ev.clientY - r.top) / r.height : 0 };
  };

  async function takePicture() {
    try {
      const p = await api.picture();
      img.src = `data:${p.mime};base64,${p.data}`; img.hidden = false;
      if (p.w > 0 && p.h > 0) stage.style.aspectRatio = `${p.w} / ${p.h}`;
      tell('Here is the picture.');
    } catch (e) { tell(e instanceof Error && e.message ? e.message : "I can't see the camera."); }
  }
  const close = doc.getElementById('cam-close');
  const setOpen = (on: boolean) => {
    panel.hidden = !on;
    open.setAttribute('aria-expanded', String(on));
    if (on) stage.focus(); else if (doc.activeElement === null || panel.contains(doc.activeElement) || doc.activeElement === doc.body) open.focus();
  };
  close?.addEventListener('click', () => setOpen(false));
  open.addEventListener('click', async () => {
    setOpen(panel.hidden);
    if (panel.hidden) return;
    try { const m = await api.marks(); if (m.start) boxes.start = m.start; if (m.drop) boxes.drop = m.drop; draw(); } catch { /* no saved spots yet */ }
    await takePicture();
  });
  need(doc, 'cam-new').addEventListener('click', () => void takePicture());
  for (const s of ['start', 'drop'] as Spot[]) pickBtn[s].addEventListener('click', () => { spot = s; corner = 'top-left'; draw(); tell(describeBox(names[s], boxes[s])); });

  stage.addEventListener('pointerdown', (ev) => { drag = point(ev as MouseEvent); });
  stage.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const b = boxFromPoints(drag, point(ev as MouseEvent)); if (b) { boxes[spot] = b; draw(); }
  });
  const endDrag = (ev: Event) => {
    if (!drag) return;
    const b = boxFromPoints(drag, point(ev as MouseEvent)); drag = null;
    if (b) { boxes[spot] = b; draw(); tell(describeBox(names[spot], b)); }
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', () => { drag = null; });

  stage.addEventListener('keydown', (ev) => {
    const k = (ev as KeyboardEvent).key;
    const d = (ev as KeyboardEvent).shiftKey ? 0.05 : 0.01;
    const move: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
    if (!move[k]) return;
    ev.preventDefault();
    boxes[spot] = moveCorner(boxes[spot] ?? startBox(), corner, move[k][0], move[k][1]);
    draw(); tell(`${describeBox(names[spot], boxes[spot])} Moving the ${corner} corner.`);
  });
  need(doc, 'cam-next').addEventListener('click', () => {
    if (!boxes[spot]) { boxes[spot] = startBox(); draw(); }
    corner = corner === 'top-left' ? 'bottom-right' : 'top-left';
    tell(`Now moving the ${corner} corner of the ${names[spot]}.`);
  });
  need(doc, 'cam-save').addEventListener('click', async () => {
    if (!boxes.start && !boxes.drop) return tell('Draw the Start spot first.');
    try {
      await api.marks({ ...(boxes.start ? { start: boxes.start } : {}), ...(boxes.drop ? { drop: boxes.drop } : {}) });
      tell(boxes.drop ? 'Saved the start spot and the drop-off spot.' : 'Saved the start spot. No drop-off spot is set, so I will not check the end.');
      onSaved();
    } catch (e) { tell(e instanceof Error && e.message ? e.message : 'I could not save the spots.'); }
  });
  return { boxes, get spot() { return spot; }, get corner() { return corner; } };
}

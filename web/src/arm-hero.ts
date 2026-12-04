import type { Box, Picture } from '../../apps/arm-helper/src/protocol.js';
import type { ArmCheck } from './arm-morning.js';

export const HERO_EVERY_MS = 150;          // about 6 pictures a second, also while teaching and running
export const HERO_REDUCED_MS = 3000;       // prefers-reduced-motion: a calm refresh
export interface Marks { start: Box | null; drop: Box | null }
/** One camera picture together with the boxes that were set when it was taken. */
export interface Shot { pic: Picture; marks: Marks }
export interface HeroApi {
  picture(): Promise<Picture>;
  marks(): Promise<Marks>;
}
export interface HeroOptions {
  /** True while the Mark the spots dialog is open: no snapshot is requested then. */
  busy: () => boolean;
  everyMs?: number;
  /** Called each time the hero picture changes (null when there is none). */
  onShot?: (s: Shot | null) => void;
}

/** Where a box (fractions of the picture) lands in a hero of W x H that shows the picture with object-fit: cover. Fractions of the hero. */
export function coverBox(b: Box, pw: number, ph: number, W: number, H: number): Box {
  if (!(pw > 0 && ph > 0 && W > 0 && H > 0)) return b;   // size unknown: plain fractions
  const k = Math.max(W / pw, H / ph);
  const iw = pw * k, ih = ph * k, ox = (W - iw) / 2, oy = (H - ih) / 2;
  return { x: (ox + b.x * iw) / W, y: (oy + b.y * ih) / H, w: (b.w * iw) / W, h: (b.h * ih) / H };
}

const need = (doc: Document, id: string) => { const e = doc.getElementById(id); if (!e) throw new Error(`Missing #${id} in the page.`); return e; };

/** The arm state chip: "Ready · checked 23:58". */
export function stateChip(c: ArmCheck | null): string {
  if (!c) return 'Not checked yet';
  return c.ok ? 'Ready · the medicine bottle is on its spot' : `Not ready · ${c.reason}`;
}
export type ChipTone = 'green' | 'red' | 'amber' | 'none';

/** Wait until the browser has decoded the picture, so swapping it in never shows a blank frame. */
async function decoded(win: Window, src: string): Promise<void> {
  const Img = (win as unknown as { Image?: typeof Image }).Image;
  if (!Img) return;
  const probe = new Img();
  probe.src = src;
  try { await probe.decode?.(); } catch { /* show it anyway */ }
}

/** The hero: the latest camera snapshot with the start and drop-off boxes on it. Refreshes while idle. */
export function mountHero(doc: Document, api: HeroApi, opts: HeroOptions) {
  const hero = need(doc, 'hero');
  const frame = need(doc, 'hero-frame');
  const img = need(doc, 'hero-img') as HTMLImageElement;
  const live = need(doc, 'hero-live');
  const stateEl = need(doc, 'hero-state');
  const dotEl = need(doc, 'hero-dot');
  const boxEl = { start: need(doc, 'hero-box-start'), drop: need(doc, 'hero-box-drop') };
  const win = doc.defaultView!;
  const reduced = !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let marks: Marks = { start: null, drop: null };
  let marksLoaded = false;
  let last: Shot | null = null;
  let inflight: Promise<Shot | null> | null = null;

  const place = (e: HTMLElement, raw: Box | null, pic?: Picture) => {
    e.hidden = !raw;
    const b = raw && pic ? coverBox(raw, pic.w, pic.h, hero.clientWidth, hero.clientHeight) : raw;
    if (b) { e.style.left = `${b.x * 100}%`; e.style.top = `${b.y * 100}%`; e.style.width = `${b.w * 100}%`; e.style.height = `${b.h * 100}%`; }
  };
  const show = (s: Shot | null) => {   // the picture is swapped in place: same box, no hide/show, no layout change
    last = s;
    opts.onShot?.(s);
    hero.dataset.state = s ? 'live' : 'off';
    frame.hidden = !s; live.hidden = !s;
    if (!s) return;
    img.src = `data:${s.pic.mime};base64,${s.pic.data}`;
    place(boxEl.start, s.marks.start, s.pic); place(boxEl.drop, s.marks.drop, s.pic);
  };
  win.addEventListener('resize', () => { if (last) show(last); });
  async function loadMarks() {
    try { marks = await api.marks(); } catch { /* no saved spots yet */ }
    marksLoaded = true;
  }
  /** Take one picture now. Null when the camera does not answer within `ms`. */
  function snap(ms = 5000): Promise<Shot | null> {
    inflight ??= (async () => {
      if (!marksLoaded) await loadMarks();
      try {
        const s = { pic: await api.picture(), marks };
        await decoded(win, `data:${s.pic.mime};base64,${s.pic.data}`);   // swap only when ready: no flash
        show(s);
        return s;
      } catch { show(null); return null; }
    })().finally(() => { inflight = null; });
    let t: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((res) => { t = win.setTimeout(() => res(null), ms); });
    return Promise.race([inflight, late]).finally(() => win.clearTimeout(t));
  }
  const refresh = async () => { if (opts.busy()) return; await snap(); };
  const timer = win.setInterval(() => void refresh(), opts.everyMs ?? (reduced ? HERO_REDUCED_MS : HERO_EVERY_MS));
  void refresh();

  return {
    refresh, snap, setState: (t: string, tone: ChipTone = 'none') => {
      stateEl.textContent = t; dotEl.dataset.tone = tone;
      stateEl.title = t;   // the chip cuts a long text with an ellipsis; the full text is in the title and the page's live region
    },
    latest: () => last,
    /** Boxes changed (saved in "Mark the spots"). */
    async reloadMarks() { await loadMarks(); if (last) show({ pic: last.pic, marks }); },
    marks: () => marks,
    destroy: () => win.clearInterval(timer),
  };
}

import type { Box, Picture } from '../../apps/arm-helper/src/protocol.js';
import type { ArmCheck } from './arm-morning.js';

export const HERO_EVERY_MS = 3000;
export interface Marks { start: Box | null; drop: Box | null }
/** One camera picture together with the boxes that were set when it was taken. */
export interface Shot { pic: Picture; marks: Marks }
export interface HeroApi {
  picture(): Promise<Picture>;
  marks(): Promise<Marks>;
}
export interface HeroOptions {
  /** True while teaching, running or setting up the camera: no snapshot is requested then. */
  busy: () => boolean;
  everyMs?: number;
}

const need = (doc: Document, id: string) => { const e = doc.getElementById(id); if (!e) throw new Error(`Missing #${id} in the page.`); return e; };
const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** The arm state chip: "Ready · checked 23:58". */
export function stateChip(c: ArmCheck | null): string {
  if (!c) return 'Not checked yet';
  return c.ok ? `Ready · checked ${hhmm(c.at)}` : `Not ready · ${c.reason}`;
}

/** The hero: the latest camera snapshot with the start and drop-off boxes on it. Refreshes while idle. */
export function mountHero(doc: Document, api: HeroApi, opts: HeroOptions) {
  const hero = need(doc, 'hero');
  const frame = need(doc, 'hero-frame');
  const img = need(doc, 'hero-img') as HTMLImageElement;
  const live = need(doc, 'hero-live');
  const stateEl = need(doc, 'hero-state');
  const boxEl = { start: need(doc, 'hero-box-start'), drop: need(doc, 'hero-box-drop') };
  const win = doc.defaultView!;
  let marks: Marks = { start: null, drop: null };
  let marksLoaded = false;
  let last: Shot | null = null;
  let inflight: Promise<Shot | null> | null = null;

  const place = (e: HTMLElement, b: Box | null) => {
    e.hidden = !b;
    if (b) { e.style.left = `${b.x * 100}%`; e.style.top = `${b.y * 100}%`; e.style.width = `${b.w * 100}%`; e.style.height = `${b.h * 100}%`; }
  };
  const show = (s: Shot | null) => {
    last = s;
    hero.dataset.state = s ? 'live' : 'off';
    frame.hidden = !s; live.hidden = !s;
    if (!s) return;
    img.src = `data:${s.pic.mime};base64,${s.pic.data}`;
    frame.style.setProperty('--ratio', String(s.pic.w && s.pic.h ? s.pic.w / s.pic.h : 4 / 3));
    place(boxEl.start, s.marks.start); place(boxEl.drop, s.marks.drop);
  };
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
        show(s);
        return s;
      } catch { show(null); return null; }
    })().finally(() => { inflight = null; });
    let t: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((res) => { t = win.setTimeout(() => res(null), ms); });
    return Promise.race([inflight, late]).finally(() => win.clearTimeout(t));
  }
  const refresh = async () => { if (opts.busy()) return; await snap(); };
  const timer = win.setInterval(() => void refresh(), opts.everyMs ?? HERO_EVERY_MS);
  void refresh();

  return {
    refresh, snap, setState: (t: string) => { stateEl.textContent = t; },
    latest: () => last,
    /** Boxes changed (saved in "Mark the spots"). */
    async reloadMarks() { await loadMarks(); if (last) show({ pic: last.pic, marks }); },
    marks: () => marks,
    destroy: () => win.clearInterval(timer),
  };
}

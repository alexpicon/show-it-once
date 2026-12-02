import { isVisible } from '../../screen-helper/src/a11y.js';

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const LIVE = '[role=status],[role=alert],[role=log],[aria-live]:not([aria-live=off])';
/** Numbers and clocks change by themselves, so they prove nothing. */
const NOISE = /^[\d\s:.,/-]*$/;

function eachElement(doc: Document, f: (el: Element) => void) {
  for (const el of Array.from(doc.body?.querySelectorAll('*') ?? [])) {
    if (SKIP.has(el.tagName) || el.id === 'sio-overlay' || el.closest('#sio-overlay')) continue;
    f(el);
  }
}
const liveEl = (el: Element) => el.matches(LIVE);

/** Visible text on the page as short lines. Live regions come first, as whole lines. */
export function pageLines(doc: Document): { live: string[]; other: string[] } {
  const live: string[] = [], other: string[] = [];
  eachElement(doc, (el) => {
    if (!isVisible(el)) return;
    if (liveEl(el)) { const t = clean(el.textContent); if (t) live.push(t); return; }
    if (el.closest(LIVE)) return;
    const own = clean(Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
    if (own && own.length <= 120 && !NOISE.test(own)) other.push(own);
  });
  return { live, other };
}

export const snapshot = (doc: Document): Set<string> => { const l = pageLines(doc); return new Set([...l.live, ...l.other]); };

/** The first new line since the snapshot: a live region first, then other visible text. null if nothing new. */
export function newText(before: Set<string>, doc: Document): string | null {
  const l = pageLines(doc);
  return l.live.find((t) => !before.has(t) && !NOISE.test(t)) ?? l.other.find((t) => !before.has(t)) ?? null;
}

/** True when the page says the text now (any visible line contains it, ignoring case). */
export function pageSays(doc: Document, text: string): boolean {
  const want = clean(text).toLowerCase();
  if (!want) return true;
  const l = pageLines(doc);
  return [...l.live, ...l.other].some((t) => t.toLowerCase().includes(want));
}

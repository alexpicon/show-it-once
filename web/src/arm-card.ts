/** The result cards on the arm page, in the same look as the extension's: pictures, title, green check line, Close. */
import { cropTile, contextTile } from './arm-crop.js';
import type { Shot } from './arm-hero.js';

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
}
function button(doc: Document, text: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el(doc, 'button', cls, text); b.type = 'button'; b.addEventListener('click', onClick); return b;
}

/** The snapshots taken just before and just after a run. Either may be missing. */
export interface Shots { before: Shot | null; after: Shot | null }
const tiles = (doc: Document, s?: Shots): HTMLElement[] => [
  cropTile(doc, s?.before ?? null, 'start', 'Before', 'Start spot before the run'),
  cropTile(doc, s?.after ?? null, 'drop', 'After', 'Drop-off spot after the run'),
];

export interface DoneInfo {
  title: string;
  /** The green line, only when the drop-off spot was checked and matched. */
  check: string | null;
  /** A plain line (not green) when something could not be looked at. */
  note?: string | null;
  /** "1 press instead of asking someone". Never a number of presses by hand: the arm has no honest count. */
  press?: boolean;
  shots?: Shots;
}

export function showDone(doc: Document, host: HTMLElement, d: DoneInfo, onClose: () => void): void {
  host.className = 'proof';
  const close = button(doc, 'Close', onClose, 'close');
  const body: HTMLElement[] = [el(doc, 'p', 'label', 'Done'), el(doc, 'h2', 'card-title', d.title)];
  if (d.check) body.push(el(doc, 'p', 'card-check', `✓ ${d.check}`));
  if (d.note) body.push(el(doc, 'p', 'card-note', d.note));
  const foot = el(doc, 'div', 'foot');
  if (d.press) {
    const big = el(doc, 'p', 'card-big');
    const n = el(doc, 'b', '', '1'); n.setAttribute('aria-hidden', 'true');
    big.append(n, el(doc, 'span', '', ' press'), el(doc, 'span', 'quiet', ' instead of asking someone'));
    foot.append(big);
  }
  foot.append(close);
  host.replaceChildren(...tiles(doc, d.shots), el(doc, 'div', 'proof-body', ''), );
  host.lastElementChild!.append(...body, foot);
  host.hidden = false;
}

export interface FailedHandlers { onTry(): void; onTell(): void; onStop(): void }
/** Returns the three buttons, in order, so the scanner can light them. */
export function showFailed(doc: Document, host: HTMLElement, d: { title: string; reason: string; shots?: Shots }, h: FailedHandlers): HTMLButtonElement[] {
  host.className = 'proof failed';
  const btns = [button(doc, 'Try again', h.onTry, 'close'), button(doc, 'Tell my helper', h.onTell), button(doc, 'Stop', h.onStop, 'stopish')];
  const choices = el(doc, 'div', 'choices'); choices.append(...btns);
  const body = el(doc, 'div', 'proof-body');
  body.append(el(doc, 'p', 'label', "Didn't finish"), el(doc, 'h2', 'card-title', d.title), el(doc, 'p', 'card-reason', d.reason), choices);
  host.replaceChildren(...tiles(doc, d.shots), body);
  host.hidden = false;
  return btns;
}

/** The refusal: the job needs a fix, so nothing moves. Same fixed size as the done card. The text is also in the page's one live region (status). */
export function showRefusal(doc: Document, host: HTMLElement, d: { title: string; reason: string; hint: string; told: boolean; shots?: Shots }, onClose: () => void): void {
  host.className = 'proof refused';
  const mark = el(doc, 'span', 'card-mark', '✕'); mark.setAttribute('aria-hidden', 'true');
  const head = el(doc, 'div', 'refuse-head'); head.append(mark, el(doc, 'h2', 'card-title', d.title));
  const body = el(doc, 'div', 'proof-body');
  const foot = el(doc, 'div', 'foot');
  if (d.told) foot.append(el(doc, 'p', 'quiet', 'I told your helper.'));
  foot.append(button(doc, 'Close', onClose, 'close'));
  body.append(head, el(doc, 'p', 'card-reason', d.reason), el(doc, 'p', 'card-hint', d.hint), foot);
  host.replaceChildren(contextTile(doc, d.shots?.before ?? null, 'Start spot now', 'The start spot now, with no medicine bottle on it'), body);
  host.hidden = false;
}

export function hideCard(host: HTMLElement): void { host.replaceChildren(); host.hidden = true; }

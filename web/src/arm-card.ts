/** The result cards on the arm page, in the same look as the extension's: title, green check line, Close. */

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
}
function button(doc: Document, text: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el(doc, 'button', cls, text); b.type = 'button'; b.addEventListener('click', onClick); return b;
}

export interface DoneInfo {
  title: string;
  /** The green line, only when the drop-off spot was checked and matched. */
  check: string | null;
  /** A plain line (not green) when something could not be looked at. */
  note?: string | null;
  /** "1 press instead of asking someone". Never a number of presses by hand: the arm has no honest count. */
  press?: boolean;
}

export function showDone(doc: Document, host: HTMLElement, d: DoneInfo, onClose: () => void): void {
  const close = button(doc, 'Close', onClose, 'close');
  const parts: HTMLElement[] = [el(doc, 'p', 'label', 'Done'), el(doc, 'h2', 'card-title', d.title)];
  if (d.check) parts.push(el(doc, 'p', 'card-check', `✓ ${d.check}`));
  if (d.note) parts.push(el(doc, 'p', 'card-note', d.note));
  if (d.press) {
    const big = el(doc, 'p', 'card-big');
    const n = el(doc, 'b', '', '1'); n.setAttribute('aria-hidden', 'true');
    big.append(n, el(doc, 'span', '', 'press'));
    parts.push(el(doc, 'hr', 'rule'), big, el(doc, 'p', 'quiet', 'instead of asking someone'));
  }
  host.replaceChildren(...parts, close);
  host.hidden = false;
}

export interface FailedHandlers { onTry(): void; onTell(): void; onStop(): void }
/** Returns the three buttons, in order, so the scanner can light them. */
export function showFailed(doc: Document, host: HTMLElement, d: { title: string; reason: string }, h: FailedHandlers): HTMLButtonElement[] {
  const btns = [button(doc, 'Try again', h.onTry, 'close'), button(doc, 'Tell my helper', h.onTell), button(doc, 'Stop', h.onStop, 'stopish')];
  host.replaceChildren(
    el(doc, 'p', 'label', "Didn't finish"), el(doc, 'h2', 'card-title', d.title), el(doc, 'p', 'card-reason', d.reason),
    ...btns,
  );
  host.hidden = false;
  return btns;
}

export function hideCard(host: HTMLElement): void { host.replaceChildren(); host.hidden = true; }

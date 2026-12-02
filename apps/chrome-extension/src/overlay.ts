import { Scanner, type Clock } from '../../../skeleton/src/scanner.js';
import type { Speech } from '../../../skeleton/src/speech.js';

export interface OverlayItem { label: string; spoken?: string; /** a quiet note shown beside the label, not spoken */ tag?: string; onPick(): void }
export interface OverlayOptions { speech: Pick<Speech, 'speak' | 'cancel'>; clock?: Clock; dwellMs?: number; onStop?(): void }

/** Studio look. Text is ink on white, or white on forest green (7.5:1). Items are 64px, buttons 48px. */
export const OVERLAY_CSS = `
:host { all: initial; }
.card { position: fixed; z-index: 2147483647; right: 16px; bottom: 16px; width: min(380px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
  background: #fff; color: #1d1d1b; border: 1px solid #8d8a7e; border-radius: 16px; padding: 16px; font: 18px/1.5 'Hanken Grotesk', system-ui, sans-serif; box-shadow: 0 0 0 4px #f4f1ea; }
.label { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #3f3e39; }
h2 { margin: 0 0 12px; font: 300 28px/1.15 'Newsreader', Georgia, serif; color: #1d1d1b; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
li { min-height: 64px; display: flex; align-items: center; padding: 12px 16px; border: 1px solid #8d8a7e; border-radius: 12px; background: #fff; color: #1d1d1b; font-size: 20px; }
li .tag { margin-left: auto; padding-left: 12px; font-size: 14px; font-weight: 400; letter-spacing: .04em; }
li.lit { background: #2f5d4a; color: #fff; font-weight: 700; outline: 3px solid #1d1d1b; outline-offset: 2px; border-color: #1d1d1b; font-size: 22px; }
.dwell { margin: 12px 0 0; min-height: 24px; color: #1d1d1b; font-variant-numeric: tabular-nums; }
.bar { display: block; height: 4px; margin-top: 4px; background: #dcd7cb; border-radius: 2px; overflow: hidden; }
.bar i { display: block; height: 100%; width: 100%; background: #2f5d4a; transform-origin: left; animation: fill var(--dwell, 2s) linear infinite; }
@keyframes fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@media (prefers-reduced-motion: reduce) { .bar { display: none; } .bar i { animation: none; } }
.reason { margin: 0 0 12px; font-size: 18px; font-weight: 700; color: #1d1d1b; }
.hint { margin: 8px 0 0; color: #3f3e39; font-size: 16px; }
.live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
button { min-height: 48px; min-width: 48px; margin-top: 12px; padding: 8px 20px; font: 700 18px 'Hanken Grotesk', system-ui, sans-serif; border-radius: 12px; border: 1px solid #b3261e; background: #b3261e; color: #fff; cursor: pointer; }
.check { margin: 0 0 12px; font-size: 18px; font-weight: 700; color: #1b3f31; }
.done h2 { margin-bottom: 8px; }
.rule { border: 0; border-top: 1px solid #dcd7cb; margin: 12px 0; }
.big { display: flex; align-items: baseline; gap: 8px; margin: 0; }
.big b { font: 300 40px/1 'Newsreader', Georgia, serif; color: #2f5d4a; font-variant-numeric: tabular-nums; }
.big span { font-size: 20px; }
.quiet { margin: 4px 0 0; color: #54534d; font-size: 16px; font-variant-numeric: tabular-nums; }
button.close { background: #2f5d4a; border-color: #2f5d4a; margin-top: 8px; }
:focus-visible { outline: 3px solid #1d1d1b; outline-offset: 3px; box-shadow: 0 0 0 6px #fff; }
`;

/** The scanning menu that sits over the page. One scanner, any list of items. */
export class Overlay {
  readonly host: HTMLElement;
  private root: ShadowRoot;
  private list!: HTMLUListElement;
  private live!: HTMLElement;
  private dwell!: HTMLElement;
  private scanner: Scanner<OverlayItem> | null = null;
  private dwellMs: number;
  visible = false;
  items: OverlayItem[] = [];
  constructor(private doc: Document, private o: OverlayOptions) {
    this.dwellMs = o.dwellMs ?? 2000;
    this.host = doc.createElement('div');
    this.host.id = 'sio-overlay';
    this.root = this.host.attachShadow({ mode: 'open' });
    // the one polite live region: everything that is spoken is also written here, once
    this.live = this.el('div', 'live'); this.live.setAttribute('role', 'status'); this.live.setAttribute('aria-live', 'polite'); this.live.setAttribute('aria-atomic', 'true');
  }
  get scanning() { return this.scanner?.state === 'scanning'; }
  setDwell(ms: number) { this.dwellMs = ms; this.scanner?.setDwell(ms); }

  /** The done card: title, the green check line, the presses, and a Close button. No menu, no STOP. */
  showDone(title: string, d: { check: string | null; hand: number | null }, onClose: () => void) {
    this.scanner?.stop(); this.scanner = null; this.items = [];
    const style = this.el('style'); style.textContent = OVERLAY_CSS;
    const card = this.el('div', 'card done');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', `Show It Once: ${title}`);
    card.append(this.el('p', 'label', 'Switch mode'), this.el('h2', '', title));
    const said: string[] = [title];
    if (d.check !== null) { const t = `I checked: the page says "${d.check}"`; card.append(this.el('p', 'check', `✓ ${t}`)); said.push(t); }
    if (d.hand !== null) {
      card.append(this.el('hr', 'rule'));
      const big = this.el('p', 'big'); big.append(this.el('b', '', '1'), this.el('span', '', 'press')); big.firstElementChild!.setAttribute('aria-hidden', 'true');
      card.append(big, this.el('p', 'quiet', `By hand: about ${d.hand} ${d.hand === 1 ? 'press' : 'presses'}`));
      said.push(`1 press. By hand: about ${d.hand} ${d.hand === 1 ? 'press' : 'presses'}`);
    }
    const close = this.el('button', 'close', 'Close'); close.type = 'button';
    close.addEventListener('click', onClose);
    card.append(close, this.live);
    this.root.replaceChildren(style, card);
    if (!this.host.isConnected) (this.doc.body ?? this.doc.documentElement).append(this.host);
    this.visible = true;
    this.announce(said.join('. ') + '.');
  }

  private text(s: string) { return this.doc.createTextNode(s); }
  private el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
    const e = this.doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
  }
  private reduced() { return !!this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }

  /** Shows a list. With autostart the scan begins at once (used for choices after a failure). */
  show(title: string, items: OverlayItem[], opts: { autostart?: boolean; /** start scanning by itself after this many ms */ startAfterMs?: number; hint?: string; intro?: string; /** why, in words: shown under the title and read as the dialog's description */ reason?: string } = {}) {
    this.scanner?.stop();
    this.items = items;
    const style = this.el('style'); style.textContent = OVERLAY_CSS;
    const card = this.el('div', 'card');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', `Show It Once: ${title}`);
    const label = this.el('p', 'label', 'Switch mode');
    const h = this.el('h2', '', title);
    let reason: HTMLElement | null = null;
    if (opts.reason) { reason = this.el('p', 'reason', opts.reason); reason.id = 'sio-reason'; card.setAttribute('aria-describedby', 'sio-reason'); }
    this.list = this.el('ul'); this.list.setAttribute('role', 'listbox'); this.list.setAttribute('aria-label', title); this.list.tabIndex = 0;
    items.forEach((it, i) => {
      const li = this.el('li', '', it.label); if (it.tag) li.append(this.el('span', 'tag', it.tag)); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false'); li.id = `sio-item-${i}`;
      this.list.append(li);
    });
    this.dwell = this.el('p', 'dwell');
    const hint = this.el('p', 'hint', opts.hint ?? 'Press Space to start, and again when the right one lights up. Escape is STOP.');
    const stop = this.el('button', '', 'STOP'); stop.type = 'button';
    stop.addEventListener('click', () => this.stopPress());
    card.append(label, h, ...(reason ? [reason] : []), this.list, this.dwell, hint, stop, this.live);
    this.root.replaceChildren(style, card);
    if (!this.host.isConnected) (this.doc.body ?? this.doc.documentElement).append(this.host);
    this.visible = true;
    this.scanner = new Scanner<OverlayItem>(items, this.dwellMs, {
      highlight: (i, it) => {
        Array.from(this.list.children).forEach((c, n) => { c.classList.toggle('lit', n === i); c.setAttribute('aria-selected', String(n === i)); });
        this.list.setAttribute('aria-activedescendant', `sio-item-${i}`);
        if (this.root.activeElement !== this.list) this.list.focus({ preventScroll: true }); // a screen reader follows the lit option
        this.setDwellLine();
        this.announce(`${it.label}, item ${i + 1} of ${items.length}`);
        this.o.speech.speak(it.spoken ?? it.label);
      },
      select: (it) => { this.announce(`Selected ${it.label}`); this.o.speech.speak(`Selected ${it.spoken ?? it.label}`); it.onPick(); },
      stop: () => { Array.from(this.list.children).forEach((c) => { c.classList.remove('lit'); c.setAttribute('aria-selected', 'false'); }); this.list.removeAttribute('aria-activedescendant'); },
    }, this.o.clock);
    if (opts.intro) { this.announce(opts.intro); this.o.speech.speak(opts.intro); }
    if (opts.autostart) this.scanner.start();
    else if (opts.startAfterMs !== undefined) {
      const sc = this.scanner;
      const clock = this.o.clock ?? { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: unknown) => clearTimeout(id as never) };
      clock.setTimeout(() => { if (this.scanner === sc && sc.state === 'idle') sc.start(); }, opts.startAfterMs);
    }
  }

  private setDwellLine() {
    const secs = (this.dwellMs / 1000).toFixed(1);
    this.dwell.replaceChildren(this.text(`Next in ${secs} s`));
    if (!this.reduced()) {
      const bar = this.el('span', 'bar'); bar.setAttribute('aria-hidden', 'true');
      const fill = this.el('i'); fill.style.setProperty('--dwell', `${this.dwellMs}ms`); bar.append(fill);
      this.dwell.append(bar);
    }
  }
  announce(t: string) { if (this.live) { this.live.textContent = ''; this.live.textContent = t; } }

  /** The switch: starts the scan, or picks the lit item. */
  switchPress() {
    if (!this.scanner) return;
    if (this.scanner.state === 'scanning') this.scanner.press(); else this.scanner.start();
  }
  /** STOP: ends the scan, cancels speech, and tells the owner. */
  stopPress() {
    this.scanner?.stop();
    this.o.speech.cancel();
    this.announce('Stopped.');
    this.o.onStop?.();
  }
  hide() {
    this.scanner?.stop(); this.scanner = null;
    this.host.remove();
    this.visible = false; this.items = [];
  }
}

/** The scan time the user can pick, in ms. */
export const MIN_DWELL_MS = 500;
export const MAX_DWELL_MS = 5000;

export type Clock = {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
};
export type ScannerState = 'idle' | 'scanning' | 'selected' | 'stopped';
export interface ScannerEvents<T> {
  highlight?(index: number, item: T): void;
  select?(item: T, index: number): void;
  stop?(): void;
}

export class Scanner<T> {
  state: ScannerState = 'idle';
  index = -1;
  private timer: unknown = null;
  constructor(
    private items: T[],
    public dwellMs: number,
    private events: ScannerEvents<T> = {},
    private clock: Clock = globalThis as unknown as Clock,
  ) {}

  setItems(items: T[]) { this.items = items; if (this.index >= items.length) this.index = -1; }
  /** Applies from the next item on. */
  setDwell(ms: number) { this.dwellMs = Math.max(1, ms); }

  start() {
    this.clear();
    if (this.items.length === 0) { this.state = 'idle'; return; }
    this.state = 'scanning';
    this.index = -1;
    this.advance();
  }

  private advance() {
    this.index = (this.index + 1) % this.items.length;
    this.events.highlight?.(this.index, this.items[this.index]);
    this.timer = this.clock.setTimeout(() => this.advance(), this.dwellMs);
  }

  /** Switch press: selects what is highlighted now. Duration is never considered. */
  press() {
    if (this.state !== 'scanning' || this.index < 0) return;
    this.clear();
    this.state = 'selected';
    this.events.select?.(this.items[this.index], this.index);
  }

  stop() {
    this.clear();
    this.state = 'stopped';
    this.events.stop?.();
  }

  private clear() {
    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
  }
}

import { scanTimeFromDelays } from '../../skeleton/src/calibration.js';
import { MIN_DWELL_MS, MAX_DWELL_MS } from '../../skeleton/src/scanner.js';

export const CUES = 5;
export const MIN_GAP_MS = 1500;
export const MAX_GAP_MS = 3000;
export const MISSED_MS = 5000;
export const MIN_PRESSES = 3;
export const NOT_ENOUGH = "I didn't catch enough presses. Let's try again.";
export const SCAN_TIME_KEY = 'sio.scantime.v1';

export interface SetupClock {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  now(): number;
}

export interface SetupIO {
  clock: SetupClock;
  random: () => number;
  /** Plays the beep and shows the cue. */
  cue(n: number): void;
  speak(text: string): void;
  announce(text: string): void;
  progress?(n: number, total: number): void;
}

export const secondsText = (ms: number) => `${Math.round(ms / 100) / 10}`;

/** Times the press delay for five cues, then returns the scan time. Resolves null if cancelled. */
export class SwitchSetup {
  private waiting: { t0: number; done: (delay: number) => void } | null = null;
  private timer: unknown = null;
  private cancelled = false;
  private wake: (() => void) | null = null;
  active = false;
  delays: number[] = [];

  constructor(private io: SetupIO) {}

  /** The user's switch (Space). Counts only after a cue; earlier presses are ignored. */
  press() {
    const w = this.waiting;
    if (w) w.done(this.io.clock.now() - w.t0);
  }

  cancel() {
    if (!this.active) return;
    this.cancelled = true;
    this.waiting = null;
    if (this.timer !== null) this.io.clock.clearTimeout(this.timer);
    this.timer = null;
    this.wake?.();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.wake = resolve;
      this.timer = this.io.clock.setTimeout(() => { this.timer = null; resolve(); }, ms);
    });
  }

  async run(): Promise<{ delays: number[]; scanMs: number | null } | null> {
    const { clock } = this.io;
    this.active = true;
    this.cancelled = false;
    this.delays = [];
    this.io.speak('Press your switch when you hear the beep.');
    try {
      for (let n = 1; n <= CUES; n++) {
        this.io.progress?.(n, CUES);
        await this.sleep(MIN_GAP_MS + this.io.random() * (MAX_GAP_MS - MIN_GAP_MS));
        if (this.cancelled) return null;
        const delay = await new Promise<number>((resolve) => {
          const done = (d: number) => {
            if (this.timer !== null) clock.clearTimeout(this.timer);
            this.timer = null; this.waiting = null; this.wake = null;
            resolve(d);
          };
          this.waiting = { t0: clock.now(), done };
          this.wake = () => resolve(-1);
          this.timer = clock.setTimeout(() => done(-2), MISSED_MS);
          this.io.cue(n);
        });
        if (this.cancelled) return null;
        if (delay >= 0 && delay < MISSED_MS) this.delays.push(delay);
      }
      return { delays: this.delays, scanMs: this.delays.length >= MIN_PRESSES ? scanTimeFromDelays(this.delays) : null };
    } finally {
      this.active = false;
      this.waiting = null;
    }
  }
}

export function loadScanTime(storage: Pick<Storage, 'getItem'>): number | null {
  try {
    const v = Number(storage.getItem(SCAN_TIME_KEY));
    return Number.isFinite(v) && v >= MIN_DWELL_MS && v <= MAX_DWELL_MS ? v : null;
  } catch { return null; }
}
export function saveScanTime(storage: Storage, ms: number) {
  try { storage.setItem(SCAN_TIME_KEY, String(ms)); } catch { /* storage may be blocked */ }
}

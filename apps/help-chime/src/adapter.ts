import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

/** The action this adapter owns. */
export const ACTION = 'alert';
export const HELP_PHRASE = 'I need help';
/** Gentle on purpose: a soft wave, never above this gain, with short ramps so it does not click. */
export const MAX_GAIN = 0.3;
export const RAMP_S = 0.05;

/** The small part of the Web Audio API we use. A fake stands in for it in tests. */
export interface OscillatorLike {
  type: string;
  frequency: { value: number };
  connect(n: unknown): unknown;
  start(): void;
  stop(): void;
}
export interface AudioParamLike {
  value: number;
  setValueAtTime?(v: number, t: number): unknown;
  linearRampToValueAtTime?(v: number, t: number): unknown;
}
export interface AudioContextLike {
  destination: unknown;
  createOscillator(): OscillatorLike;
  createGain(): { gain: AudioParamLike; connect(n: unknown): unknown };
  currentTime?: number;
  /** 'running' once sound can play. A browser may leave it 'suspended' until a key press. */
  state?: string;
  resume?(): Promise<void>;
  close(): Promise<void> | void;
}
export interface ChimeOptions {
  createContext?: () => AudioContextLike | null;
  speak?: (text: string) => void;
  durationMs?: number;
}

const browserContext = (): AudioContextLike | null => {
  const g = globalThis as unknown as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike };
  const C = g.AudioContext ?? g.webkitAudioContext;
  try { return C ? new C() : null; } catch { return null; }
};

/** Plays a tone and says "I need help". */
export class HelpChimeAdapter implements Adapter {
  private ctx: AudioContextLike | null = null;
  private osc: OscillatorLike | null = null;
  private finish: (() => void) | null = null;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly create: () => AudioContextLike | null;
  private readonly speak: (t: string) => void;
  private readonly durationMs: number;

  constructor(opts: ChimeOptions = {}) {
    this.create = opts.createContext ?? browserContext;
    this.speak = opts.speak ?? (() => {});
    this.durationMs = opts.durationMs ?? 3000;
  }

  async record(): Promise<Step[]> {
    throw new Error('The help chime has nothing to teach.');
  }

  async check(step: Step): Promise<CheckResult> {
    if (step.action !== ACTION) return { ok: false, reason: `I don't know how to do "${step.action}".` };
    const probe = this.create();
    if (!probe) return { ok: false, reason: "I can't play sound." };
    try { await probe.resume?.(); } catch { /* checked below */ }
    const running = probe.state === 'running';
    try { await probe.close(); } catch { /* ignore */ }
    return running ? { ok: true } : { ok: false, reason: "I can't play sound." };
  }

  async run(step: Step): Promise<void> {
    void step;
    const ctx = this.create();
    if (!ctx) throw new Error("I can't play sound.");
    this.stopped = false;
    this.ctx = ctx;
    try { await ctx.resume?.(); } catch { /* checked below */ }
    if (this.stopped) { try { await ctx.close(); } catch { /* already closed */ } return; }
    if (ctx.state !== 'running') {
      this.ctx = null;
      try { await ctx.close(); } catch { /* already closed */ }
      throw new Error("I can't play sound.");
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    const t0 = ctx.currentTime ?? 0;
    const len = this.durationMs / 1000;
    const ramp = Math.min(RAMP_S, len / 2);
    const g = gain.gain;
    g.value = 0;
    g.setValueAtTime?.(0, t0);
    g.linearRampToValueAtTime?.(MAX_GAIN, t0 + ramp);
    g.setValueAtTime?.(MAX_GAIN, t0 + len - ramp);
    g.linearRampToValueAtTime?.(0, t0 + len);
    osc.connect(gain);
    gain.connect(ctx.destination);
    this.osc = osc;
    osc.start();
    this.speak(HELP_PHRASE);
    await new Promise<void>((resolve) => {
      this.finish = resolve;
      this.timer = setTimeout(resolve, this.durationMs);
    });
    await this.silence();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    await this.silence();
  }

  private async silence() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const { osc, ctx, finish } = this;
    this.osc = null; this.ctx = null; this.finish = null;
    try { osc?.stop(); } catch { /* already stopped */ }
    try { await ctx?.close(); } catch { /* already closed */ }
    finish?.();
  }
}

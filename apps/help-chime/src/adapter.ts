import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

/** The action this adapter owns. */
export const ACTION = 'alert';
export const HELP_PHRASE = 'I need help';

/** The small part of the Web Audio API we use. A fake stands in for it in tests. */
export interface OscillatorLike {
  type: string;
  frequency: { value: number };
  connect(n: unknown): unknown;
  start(): void;
  stop(): void;
}
export interface AudioContextLike {
  destination: unknown;
  createOscillator(): OscillatorLike;
  createGain(): { gain: { value: number }; connect(n: unknown): unknown };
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

/** Plays a loud tone and says "I need help". */
export class HelpChimeAdapter implements Adapter {
  private ctx: AudioContextLike | null = null;
  private osc: OscillatorLike | null = null;
  private finish: (() => void) | null = null;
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
    try { await probe.close(); } catch { /* ignore */ }
    return { ok: true };
  }

  async run(step: Step): Promise<void> {
    void step;
    const ctx = this.create();
    if (!ctx) throw new Error("I can't play sound.");
    this.ctx = ctx;
    try { await ctx.resume?.(); } catch { /* the browser may refuse until a key press */ }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    gain.gain.value = 1;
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

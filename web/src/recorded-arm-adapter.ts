import type { Adapter, CheckResult } from '../../skeleton/src/adapter.js';
import type { Step } from '../../skeleton/src/skill.js';

export interface StepLog {
  stepId: string;
  check: { ok: true } | { ok: false; reason: string };
  clipStart: number;
  clipEnd: number;
}
export interface ArmRecording { clip: string; note?: string; steps: StepLog[] }
export interface SegmentPlayer {
  play(src: string, start: number, end: number): Promise<void>;
  cancel(): void;
}

/** Plays back a recorded arm run. Checks come from the log, not from a camera. */
export class RecordedArmAdapter implements Adapter {
  constructor(private rec: ArmRecording, private player: SegmentPlayer) {}

  async record(): Promise<Step[]> {
    throw new Error('Arm skills on this site are recordings. Teaching needs the real arm.');
  }

  private entry(step: Step) { return this.rec.steps.find((s) => s.stepId === step.id); }

  async check(step: Step): Promise<CheckResult> {
    const e = this.entry(step);
    if (!e) return { ok: false, reason: `I have no recording of step ${step.id}.` };
    return e.check.ok ? { ok: true } : { ok: false, reason: e.check.reason };
  }

  async run(step: Step): Promise<void> {
    const e = this.entry(step);
    if (!e) throw new Error(`No recording for step ${step.id}.`);
    await this.player.play(this.rec.clip, e.clipStart, e.clipEnd);
  }

  async stop(): Promise<void> { this.player.cancel(); }
}

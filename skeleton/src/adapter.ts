import type { Step } from './skill.js';

export type CheckResult = { ok: true } | { ok: false; reason: string };

export interface Adapter {
  record(): Promise<Step[]>;
  check(step: Step): Promise<CheckResult>;
  run(step: Step): Promise<void>;
  stop(): Promise<void>;
  /** Optional: true while the adapter runs in Slow mode (arm steps take 3 times as long). */
  isSlow?(): boolean;
}

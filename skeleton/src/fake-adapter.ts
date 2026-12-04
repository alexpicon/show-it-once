import type { Adapter, CheckResult } from './adapter.js';
import type { Step } from './skill.js';

/** Test helper: records calls, scripted results. */
export class FakeAdapter implements Adapter {
  calls: string[] = [];
  isSlow?: () => boolean;
  recorded: Step[] = [];
  checkResult: (step: Step) => CheckResult | Promise<CheckResult> = () => ({ ok: true });
  runImpl: (step: Step) => Promise<void> | void = () => {};
  stopImpl: () => Promise<void> | void = () => {};
  async record() { this.calls.push('record'); return this.recorded; }
  async check(step: Step) { this.calls.push(`check:${step.id}`); return this.checkResult(step); }
  async run(step: Step) { this.calls.push(`run:${step.id}`); await this.runImpl(step); }
  async stop() { this.calls.push('stop'); await this.stopImpl(); }
}

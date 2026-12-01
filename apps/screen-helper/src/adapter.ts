import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';
import { findByRoleName, isEnabled, isVisible } from './a11y.js';
import { Recorder } from './recorder.js';

export class ScreenAdapter implements Adapter {
  private recorder: Recorder;
  private cancelled = false;
  private pending: Array<() => void> = [];
  constructor(private root: Document, private speak: (t: string) => void = () => {}) {
    this.recorder = new Recorder(root, speak);
  }

  /** Teach mode: call startTeaching(), let the helper click, then record() returns the steps. */
  startTeaching() { this.recorder.start(); }
  async record(): Promise<Step[]> { return this.recorder.stop(); }

  private locate(step: Step): { el?: Element; reason?: string } {
    const role = String(step.params.role ?? '');
    const name = String(step.params.name ?? '');
    const all = findByRoleName(this.root, role, name);
    if (all.length === 0) return { reason: `I can't find ${name}.` };
    if (all.length > 1) return { reason: `I found more than one ${name}, so I won't guess.` };
    const el = all[0];
    if (!isVisible(el) || !isEnabled(el)) return { reason: `${name} is there but I can't use it right now.` };
    return { el };
  }

  async check(step: Step): Promise<CheckResult> {
    const r = this.locate(step);
    return r.el ? { ok: true } : { ok: false, reason: r.reason! };
  }

  async run(step: Step): Promise<void> {
    this.cancelled = false;
    const r = this.locate(step);
    if (!r.el) throw new Error(r.reason);
    if (this.cancelled) return;
    const el = r.el as HTMLElement;
    // no focus(): it would move focus into the iframe and the pedals (Space, Escape) would stop reaching the menu
    el.click();
  }

  async stop(): Promise<void> {
    this.cancelled = true;
    for (const f of this.pending.splice(0)) f();
  }
}

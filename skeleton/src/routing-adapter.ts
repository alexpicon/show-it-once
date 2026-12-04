import type { Adapter, CheckResult } from './adapter.js';
import type { Step } from './skill.js';

/** Which adapter owns which action. The arm only does what its teach flow produces: move and grip. */
export const DEFAULT_OWNERS: Record<string, string> = {
  move: 'arm', grip: 'arm', click: 'screen', alert: 'chime', call: 'home-switch',
};

/** Sends each step to the adapter that owns its action. The Engine sees one adapter. */
export class RoutingAdapter implements Adapter {
  constructor(
    private adapters: Record<string, Adapter>,
    private owners: Record<string, string> = DEFAULT_OWNERS,
  ) {}

  private owner(step: Step): Adapter | string {
    const name = Object.hasOwn(this.owners, step.action) ? this.owners[step.action] : undefined;
    if (!name) return `I don't know how to do "${step.action}".`;
    const a = Object.hasOwn(this.adapters, name) ? this.adapters[name] : undefined;
    return a ?? `I have no helper for "${step.action}".`;
  }

  async record(): Promise<Step[]> {
    throw new Error('A mixed job cannot be taught in one go. Teach each part with its own helper.');
  }

  async check(step: Step): Promise<CheckResult> {
    const a = this.owner(step);
    return typeof a === 'string' ? { ok: false, reason: a } : a.check(step);
  }

  async run(step: Step): Promise<void> {
    const a = this.owner(step);
    if (typeof a === 'string') throw new Error(a);
    await a.run(step);
  }

  /** Stops every adapter, even if one throws. Throws afterwards so the Engine can say the stop was not confirmed. */
  async stop(): Promise<void> {
    const results = await Promise.allSettled(Object.values(this.adapters).map((a) => Promise.resolve().then(() => a.stop())));
    if (results.some((r) => r.status === 'rejected')) throw new Error('One helper did not confirm the stop.');
  }
}

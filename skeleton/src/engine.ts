import type { Adapter, CheckResult } from './adapter.js';
import { isFinal, type Skill, type Step } from './skill.js';
import { CHECK_TIMEOUT_MS, RUN_TIMEOUT_MS, STOP_TIMEOUT_MS, armStepTimeoutMs, clampSpeed } from './safety.js';

export interface LogEntry { stepId: string; check: 'ok' | string; at: number }
export interface EngineIO {
  speak(text: string): void;
  show?(text: string): void;
  cancelSpeech?(): void;
  now?(): number;
}
export type RunOutcome =
  | { status: 'done'; log: LogEntry[] }
  | { status: 'failed'; reason: string; log: LogEntry[] }
  | { status: 'stopped'; log: LogEntry[] }
  | { status: 'busy'; log: LogEntry[] };
export interface Timeouts { check: number; run: number; stop: number }

export type RehearseOutcome =
  | { status: 'ok'; log: LogEntry[] }
  | { status: 'broken'; stepIndex: number; stepId: string; reason: string; log: LogEntry[] }
  | { status: 'stopped' | 'busy'; log: LogEntry[] };
export interface RehearseOptions {
  /** Only when an arm service is configured: resolves true if it answers. The arm itself is never moved. */
  pingArm?: () => Promise<boolean>;
}
/** Actions that move the arm. A rehearsal never runs them. */
export const ARM_ACTIONS: readonly string[] = ['move', 'grip'];

class Stopped extends Error {}
class TimedOut extends Error {}

/** What to say when an adapter call throws: the adapter's own message if it has one, else a generic line.
 *  Step ids are never spoken. */
function reasonOf(e: unknown, timedOut: string, generic: string): string {
  if (e instanceof TimedOut) return timedOut;
  const m = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  return m.trim() !== '' ? m.trim() : generic;
}

export class Engine {
  private abort: AbortController | null = null;
  constructor(
    private adapter: Adapter,
    private io: EngineIO,
    private timeouts: Timeouts = { check: CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS },
  ) {}

  get busy() { return this.abort !== null; }

  private say(text: string) { this.io.speak(text); this.io.show?.(text); }

  private guard<T>(p: Promise<T>, ms: number, signal: AbortSignal): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (signal.aborted) return reject(new Stopped());
      const t = setTimeout(() => done(() => reject(new TimedOut())), ms);
      const onAbort = () => done(() => reject(new Stopped()));
      const done = (fn: () => void) => { clearTimeout(t); signal.removeEventListener('abort', onAbort); fn(); };
      signal.addEventListener('abort', onAbort);
      p.then((v) => done(() => resolve(v)), (e) => done(() => reject(e)));
    });
  }

  /** Runs one skill. Ignored (status busy) while another run is active. */
  async run(skill: Skill): Promise<RunOutcome> {
    const log: LogEntry[] = [];
    if (this.abort) return { status: 'busy', log };
    const ctl = (this.abort = new AbortController());
    const now = () => (this.io.now ? this.io.now() : Date.now());
    try {
      for (const step of skill.steps) {
        let res: CheckResult;
        try {
          res = await this.guard(Promise.resolve().then(() => this.adapter.check(step)), this.timeouts.check, ctl.signal);
        } catch (e) {
          if (e instanceof Stopped) throw e;
          const why = reasonOf(e, 'I could not check this step in time.', 'I could not check this step.');
          log.push({ stepId: step.id, check: why, at: now() });
          return await this.fail(why, log);
        }
        if (!res.ok) {
          log.push({ stepId: step.id, check: res.reason, at: now() });
          return await this.fail(res.reason, log);
        }
        log.push({ stepId: step.id, check: 'ok', at: now() });
        const safe = this.clampStep(step);
        try {
          await this.guard(Promise.resolve().then(() => this.adapter.run(safe)), this.runMs(safe), ctl.signal);
        } catch (e) {
          if (e instanceof Stopped) throw e;
          const why = reasonOf(e, 'This step took too long.', 'This step failed.');
          return await this.fail(why, log);
        }
      }
      this.say(`Done. ${skill.name}`);
      return { status: 'done', log };
    } catch (e) {
      if (e instanceof Stopped) return { status: 'stopped', log };
      throw e;
    } finally {
      this.abort = null;
    }
  }

  /** A dry run: checks every step, runs only the safe ones. A final step is only checked, never run.
   *  An arm step is never run or checked on the arm: if pingArm is given, it only asks the arm service if it answers.
   *  Silent (no speech): it can run while nobody is there. */
  async rehearse(skill: Skill, opts: RehearseOptions = {}): Promise<RehearseOutcome> {
    const log: LogEntry[] = [];
    if (this.abort) return { status: 'busy', log };
    const ctl = (this.abort = new AbortController());
    const now = () => (this.io.now ? this.io.now() : Date.now());
    let armAsked = false;
    try {
      for (let i = 0; i < skill.steps.length; i++) {
        const step = skill.steps[i];
        const broken = async (reason: string): Promise<RehearseOutcome> => {
          log.push({ stepId: step.id, check: reason, at: now() });
          await this.haltAdapter();
          return { status: 'broken', stepIndex: i, stepId: step.id, reason, log };
        };
        if (skill.kind === 'arm' || ARM_ACTIONS.includes(step.action)) {
          if (opts.pingArm && !armAsked) {
            armAsked = true;
            let ok = false;
            try { ok = await this.guard(Promise.resolve().then(() => opts.pingArm!()), this.timeouts.check, ctl.signal); }
            catch (e) { if (e instanceof Stopped) throw e; }
            if (!ok) return await broken('The arm does not answer.');
          }
          log.push({ stepId: step.id, check: 'ok', at: now() });
          continue;
        }
        let res: CheckResult;
        try {
          res = await this.guard(Promise.resolve().then(() => this.adapter.check(step)), this.timeouts.check, ctl.signal);
        } catch (e) {
          if (e instanceof Stopped) throw e;
          return await broken(reasonOf(e, 'I could not check this step in time.', 'I could not check this step.'));
        }
        if (!res.ok) return await broken(res.reason);
        log.push({ stepId: step.id, check: 'ok', at: now() });
        if (isFinal(step)) continue;
        try {
          await this.guard(Promise.resolve().then(() => this.adapter.run(this.clampStep(step))), this.runMs(this.clampStep(step)), ctl.signal);
        } catch (e) {
          if (e instanceof Stopped) throw e;
          return await broken(reasonOf(e, 'This step took too long.', 'This step failed.'));
        }
      }
      return { status: 'ok', log };
    } catch (e) {
      if (e instanceof Stopped) return { status: 'stopped', log };
      throw e;
    } finally {
      this.abort = null;
    }
  }

  /** Arm steps get a timeout from their path (slow mode makes them long); everything else keeps the fixed one. */
  private runMs(step: Step): number {
    return armStepTimeoutMs(step, { slow: this.adapter.isSlow?.() === true }) ?? this.timeouts.run;
  }

  private clampStep(step: Step): Step {
    if (!('speed' in step.params)) return step;
    return { ...step, params: { ...step.params, speed: clampSpeed(step.params.speed) } };
  }

  private async fail(reason: string, log: LogEntry[]): Promise<RunOutcome> {
    this.say(reason);
    await this.haltAdapter();
    return { status: 'failed', reason, log };
  }

  private async haltAdapter() {
    try {
      await this.guard(Promise.resolve().then(() => this.adapter.stop()), this.timeouts.stop, new AbortController().signal);
    } catch {
      this.say('I could not confirm the stop. Keep hands out of the reach.');
    }
  }

  /** STOP: works from any state. Cancels speech and the run, and halts the adapter. */
  async stop(): Promise<void> {
    this.abort?.abort();
    this.io.cancelSpeech?.();
    await this.haltAdapter();
    this.say('Stopped.');
  }
}

export function runSkill(skill: Skill, adapter: Adapter, io: EngineIO) {
  return new Engine(adapter, io).run(skill);
}

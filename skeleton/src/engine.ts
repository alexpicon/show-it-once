import type { Adapter, CheckResult } from './adapter.js';
import type { Skill, Step } from './skill.js';
import { CHECK_TIMEOUT_MS, RUN_TIMEOUT_MS, STOP_TIMEOUT_MS, clampSpeed } from './safety.js';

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
          await this.guard(Promise.resolve().then(() => this.adapter.run(safe)), this.timeouts.run, ctl.signal);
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

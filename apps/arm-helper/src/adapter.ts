import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Json, Step } from '../../../skeleton/src/skill.js';
import { armStepTimeoutMs } from '../../../skeleton/src/safety.js';
import { LOST_CONNECTION, OTHER_TAB, type Box, type Command, type Frame, type Message, type Picture } from './protocol.js';

export type Proof = { skipped: true } | { skipped: false; ok: boolean; unseen?: boolean; reason?: string };
export type ReadyReport = Extract<Message, { type: 'ready_result' }>;

/** The parts of WebSocket we use, so tests can pass a mock. */
export interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(): void;
  onopen: ((ev?: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev?: unknown) => void) | null;
  onerror: ((ev?: unknown) => void) | null;
}
const OPEN = 1;

export interface ArmAdapterOptions {
  url?: string;
  socketFactory?: (url: string) => SocketLike;
  checkTimeoutMs?: number;
  runTimeoutMs?: number;
}

class Lost extends Error {}

/** Talks to the arm service. Holds no safety logic: the skeleton decides, the service halts. */
export class ArmAdapter implements Adapter {
  private sock: SocketLike | null = null;
  private opening: Promise<SocketLike> | null = null;
  private listeners = new Set<(m: Message | 'closed') => void>();
  private url: string;
  private factory: (url: string) => SocketLike;
  private checkMs: number;
  private runMs: number | null;
  private after: Frame | null = null;
  private note: string | null = null;
  private stopFailed = new Set<(reason: string) => void>();
  private replaced = false; // a newer page took the connection: this one stays quiet until reloaded
  private slow: boolean | null = null; // null until set_slow is sent; the service starts with Slow off
  private slowMs = 15000; // reading the real camera takes a moment

  constructor(opts: ArmAdapterOptions = {}) {
    this.url = opts.url ?? 'ws://127.0.0.1:8765';
    this.factory = opts.socketFactory ?? ((u) => new WebSocket(u) as unknown as SocketLike);
    this.checkMs = opts.checkTimeoutMs ?? 5000;
    this.runMs = opts.runTimeoutMs ?? null;
  }

  private connect(): Promise<SocketLike> {
    if (this.replaced) return Promise.reject(new Lost());
    if (this.sock && this.sock.readyState === OPEN) return Promise.resolve(this.sock);
    if (this.opening) return this.opening;
    this.opening = new Promise<SocketLike>((resolve, reject) => {
      let s: SocketLike;
      try { s = this.factory(this.url); } catch { this.opening = null; return reject(new Lost()); }
      s.onopen = () => { this.sock = s; this.opening = null; resolve(s); };
      s.onmessage = (ev) => {
        let m: Message;
        try { m = JSON.parse(String(ev.data)) as Message; } catch { return; }
        if (m && typeof m === 'object' && 'type' in m) {
          // STOP could not be confirmed by the arm: tell the page whatever else is going on
          if (m.type === 'replaced') this.replaced = true;
          if (m.type === 'stop_failed') for (const f of [...this.stopFailed]) f(m.reason);
          for (const l of [...this.listeners]) l(m);
        }
      };
      const lost = () => {
        if (this.sock === s) this.sock = null;
        this.opening = null;
        reject(new Lost());
        for (const l of [...this.listeners]) l('closed');
      };
      s.onclose = lost;
      s.onerror = lost;
    });
    return this.opening;
  }

  /** Send a command and wait for the first message `pick` accepts (returns a value). */
  private async ask<T>(cmd: Command, pick: (m: Message) => T | undefined, ms: number): Promise<T> {
    let t: ReturnType<typeof setTimeout> | undefined;
    const sock = await Promise.race([
      this.connect(),
      new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Lost()), ms); }),
    ]).catch(() => { throw new Lost(); }).finally(() => clearTimeout(t));
    return new Promise<T>((resolve, reject) => {
      const end = (fn: () => void) => { clearTimeout(timer); this.listeners.delete(onMsg); fn(); };
      const timer = setTimeout(() => end(() => reject(new Lost())), ms);
      const onMsg = (m: Message | 'closed') => {
        if (m === 'closed' || m.type === 'replaced') return end(() => reject(new Lost()));
        let v: T | undefined;
        try { v = pick(m); } catch (e) { return end(() => reject(e)); }
        if (v !== undefined) end(() => resolve(v));
      };
      this.listeners.add(onMsg);
      try { sock.send(JSON.stringify(cmd)); } catch { end(() => reject(new Lost())); }
    });
  }

  /** Caregiver is about to move the leader arm. Call record() when finished. */
  async startTeaching(): Promise<void> {
    await this.ask({ type: 'record_start' }, (m) => {
      if (m.type === 'status' && m.state === 'recording') return true;
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.checkMs).catch((e) => this.rethrow(e));
  }

  async record(): Promise<Step[]> {
    return this.ask({ type: 'record_stop' }, (m) => {
      if (m.type === 'recorded') { this.after = m.after ?? null; this.note = m.note ?? null; return m.steps; }
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.checkMs).catch((e) => this.rethrow(e));
  }

  /** A plain note from the last teaching (the after picture failed, say), once. Null if none. */
  takeNote(): string | null { const n = this.note; this.note = null; return n; }

  /** The picture of the drop-off spot taken when the last teaching ended, once. Null if no drop-off spot is set. */
  takeAfter(): Frame | null { const a = this.after; this.after = null; return a; }

  /** After a run: does the drop-off spot look like when it was taught? Reads only. */
  async proof(after: Frame): Promise<Proof> {
    return this.ask({ type: 'proof', after }, (m) => {
      if (m.type === 'proof_result') return m.skipped ? { skipped: true } as Proof : { skipped: false, ok: m.ok === true, unseen: m.unseen, reason: m.reason } as Proof;
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.slowMs).catch((e) => this.rethrow(e));
  }

  async check(step: Step): Promise<CheckResult> {
    try {
      return await this.ask<CheckResult>({ type: 'check', step }, (m) => {
        if (m.type === 'check_result') return m.ok ? { ok: true } : { ok: false, reason: m.reason ?? 'The check failed.' };
        if (m.type === 'error') return { ok: false, reason: m.reason };
        return undefined;
      }, this.checkMs);
    } catch {
      return { ok: false, reason: this.replaced ? OTHER_TAB : LOST_CONNECTION };
    }
  }

  /** The service starts with Slow off, so only an explicit on counts as slow. */
  isSlow(): boolean { return this.slow === true; }

  /** Tell the service about Slow mode. It holds the state and caps every motion with it. Sent again before each run. */
  async setSlow(on: boolean): Promise<void> {
    this.slow = on;
    await this.sendSlow().catch(() => { /* not connected yet: run() sends it again */ });
  }

  private async sendSlow(): Promise<void> {
    if (this.slow === null) return;
    const on = this.slow;
    await this.ask<true>({ type: 'set_slow', on }, (m) => {
      if (m.type === 'slow') return true;
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.checkMs).catch((e) => this.rethrow(e));
  }

  async run(step: Step): Promise<void> {
    if (this.slow !== null) await this.sendSlow();
    await this.ask<true>({ type: 'run', step }, (m) => {
      if (m.type === 'done' && m.stepId === step.id) return true;
      if (m.type === 'check_result' && !m.ok) throw new Error(m.reason ?? 'The check failed.');
      if (m.type === 'error') throw new Error(m.reason);
      if (m.type === 'status' && m.state === 'stopped') throw new Error('The arm stopped.');
      return undefined;
    }, this.runMs ?? armStepTimeoutMs(step, { slow: this.isSlow() }) ?? 60000).catch((e) => this.rethrow(e));
  }

  /** "Is the arm OK?" Reads only, never moves. Also tells which saved jobs can still find their medicine bottle. */
  async ready(jobs: { id: string; mark?: Json }[] = []): Promise<ReadyReport> {
    return this.ask({ type: 'ready', jobs }, (m) => {
      if (m.type === 'ready_result') return m;
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.slowMs).catch((e) => this.rethrow(e));
  }

  /** One camera picture for the setup panel. */
  async picture(): Promise<Picture> {
    return this.ask({ type: 'picture' }, (m) => {
      if (m.type === 'picture') return { mime: m.mime, w: m.w, h: m.h, data: m.data };
      if (m.type === 'picture_error') throw new Error(m.reason);
      return undefined;
    }, this.slowMs).catch((e) => this.rethrow(e));
  }

  /** Read (no argument) or save the Start spot and Drop-off spot boxes. */
  async marks(set?: { start?: Box; drop?: Box }): Promise<{ start: Box | null; drop: Box | null }> {
    return this.ask({ type: 'marks', ...(set ? { set } : {}) }, (m) => {
      if (m.type === 'marks') return { start: m.start, drop: m.drop };
      if (m.type === 'error') throw new Error(m.reason);
      return undefined;
    }, this.slowMs).catch((e) => this.rethrow(e));
  }

  /** Called when the service says it could not confirm the arm stopped. */
  onStopFailed(cb: (reason: string) => void): void { this.stopFailed.add(cb); }

  /** Sends STOP at once, even while a run is waiting. Never waits for an answer. */
  async stop(): Promise<void> {
    const s = this.sock && this.sock.readyState === OPEN ? this.sock : null;
    if (!s && this.replaced) return;
    if (s) {
      try { s.send(JSON.stringify({ type: 'stop' } satisfies Command)); return; } catch { /* fall through */ }
    }
    try {
      const sock = await Promise.race([this.connect(), new Promise<never>((_, rej) => setTimeout(() => rej(new Lost()), 1000))]);
      sock.send(JSON.stringify({ type: 'stop' } satisfies Command));
    } catch { /* the service is unreachable: nothing more we can do from here */ }
  }

  private rethrow(e: unknown): never {
    if (e instanceof Lost) throw new Error(this.replaced ? OTHER_TAB : LOST_CONNECTION);
    throw e;
  }
}

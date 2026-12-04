import { readFileSync } from 'node:fs';
import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

/** The action this adapter owns. */
export const ACTION = 'call';
export const CHECK_MS = 3000;
export const RUN_MS = 5000;

export interface HomeSwitchOptions {
  /** Hosts the helper allows. Empty or missing: only localhost and private network addresses. */
  allowedHosts?: string[];
  /** Extra request headers per host, e.g. { "homeassistant.local": { Authorization: "Bearer ..." } }. Never in git. */
  headers?: Record<string, Record<string, string>>;
  checkMs?: number;
  runMs?: number;
}
export interface RecordInput { name: string; url: string; device?: string; method?: string; success?: string }

/** Reads the helper's local file (gitignored). A missing file means no list and no tokens. */
export function loadLocalConfig(path: string): HomeSwitchOptions {
  try {
    const j = JSON.parse(readFileSync(path, 'utf8')) as HomeSwitchOptions;
    return { allowedHosts: j.allowedHosts, headers: j.headers };
  } catch { return {}; }
}

const isPrivateHost = (h: string): boolean =>
  h === 'localhost' || h === '[::1]' || h.endsWith('.local') || /^\[f[cd][0-9a-f]{2}:/i.test(h) ||
  /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)\d+\.\d+(\.\d+)?$/.test(h);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class HomeSwitchAdapter implements Adapter {
  private inflight = new Set<AbortController>();
  constructor(private opts: HomeSwitchOptions = {}) {}

  async record(input?: RecordInput): Promise<Step[]> {
    if (!input) throw new Error('Give a name, an address and what success looks like.');
    return [{
      id: 's1', action: ACTION,
      params: { name: input.name, device: input.device ?? 'the device', url: input.url, method: (input.method ?? 'POST').toUpperCase() },
      expect: input.success ? { text: input.success } : {},
    }];
  }

  private device(step: Step): string { return typeof step.params.device === 'string' ? step.params.device : 'the device'; }

  private url(step: Step): URL | null {
    try {
      const u = new URL(String(step.params.url));
      if (u.username || u.password) return null;   // no name or password in the address
      return u.protocol === 'http:' || u.protocol === 'https:' ? u : null;
    } catch { return null; }
  }

  async check(step: Step): Promise<CheckResult> {
    if (step.action !== ACTION) return { ok: false, reason: `I don't know how to do "${step.action}".` };
    const u = this.url(step);
    if (!u) return { ok: false, reason: "That address doesn't look right." };
    const list = this.opts.allowedHosts ?? [];
    const allowed = list.length ? list.some((h) => h.toLowerCase() === u.hostname.toLowerCase()) : isPrivateHost(u.hostname);
    if (!allowed) return { ok: false, reason: "That address isn't on your list." };
    try {
      await this.send(new URL('/', u.origin), 'HEAD', this.opts.checkMs ?? CHECK_MS); // the host answers on its origin; the webhook path is never touched. Any reply means it is there
      return { ok: true };
    } catch { return { ok: false, reason: `I can't reach ${this.device(step)}.` }; }
  }

  async run(step: Step): Promise<void> {
    const u = this.url(step);
    const who = this.device(step);
    if (!u) throw new Error("That address doesn't look right.");
    const method = typeof step.params.method === 'string' ? step.params.method : 'POST';
    let res: { status: number; text: string };
    try { res = await this.send(u, method, this.opts.runMs ?? RUN_MS); }
    catch (e) {
      if ((e as Error).message === 'Stopped.') throw e;
      throw new Error(`I can't reach ${who}.`);
    }
    if (res.status < 200 || res.status > 299) throw new Error(`${cap(who)} answered with an error.`);
    const want = step.expect.text;
    if (typeof want === 'string' && want && !res.text.includes(want)) {
      throw new Error(`${cap(who)} answered, but it didn't say "${want}".`);
    }
  }

  /** Aborts every request in flight. */
  async stop(): Promise<void> {
    const all = [...this.inflight];
    this.inflight.clear(); // a request no longer listed was stopped, not timed out
    for (const c of all) c.abort();
  }

  private headersFor(host: string): Record<string, string> | undefined {
    const all = this.opts.headers ?? {};
    const k = Object.keys(all).find((x) => x.toLowerCase() === host.toLowerCase());
    return k ? all[k] : undefined;
  }

  private async send(u: URL, method: string, ms: number): Promise<{ status: number; text: string }> {
    const ctl = new AbortController();
    this.inflight.add(ctl);
    const timer = setTimeout(() => ctl.abort(timeoutSignal), ms);
    try {
      const res = await fetch(u, { method, redirect: 'manual', signal: ctl.signal, headers: this.headersFor(u.hostname) });
      const text = method === 'HEAD' ? '' : await res.text();
      return { status: res.status, text };
    } catch (e) {
      if (ctl.signal.reason !== timeoutSignal && !this.inflight.has(ctl)) throw new Error('Stopped.');
      throw e;
    } finally {
      clearTimeout(timer);
      this.inflight.delete(ctl);
    }
  }
}
const timeoutSignal = new Error('timeout');

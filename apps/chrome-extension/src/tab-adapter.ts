import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import { isFinal, type Step } from '../../../skeleton/src/skill.js';
import type { Candidate } from './suggest.js';
import { plainLogged } from './plain-reason.js';

export const PAGE_LOAD_TIMEOUT_MS = 15000;
/** The Engine's check timeout for this adapter. It includes opening and loading the page. */
export const PAGE_CHECK_TIMEOUT_MS = 20000;
/** How long to wait, after a click, for a navigation to begin. */
export const NAV_GRACE_MS = 1500;
const same = (a?: string, b?: string) => !!a && !!b && a.split('#')[0] === b.split('#')[0];

export interface TabAdapterOptions {
  sendToTab(tabId: number, msg: any): Promise<any>;
  /** The tab that started the job, reused if it is already on the first page. */
  tabId?: number;
  settleMs?: number;
  /** After a step ran: how long to wait for a navigation to start before the page counts as unchanged. */
  navGraceMs?: number;
  loadTimeoutMs?: number;
  onCheck?(step: Step, result: CheckResult): void;
  onTab?(tabId: number): void;
  /** 'spot' replays stored click points with no checks (only for the compare option). */
  mode?: 'name' | 'spot';
  /** skipped: a final step is never pressed by the spot replay. */
  onSpot?(step: Step, hit: string | null, skipped?: boolean): void;
  /** Rehearsal: open its own inactive tab, never reuse one the person has open. */
  background?: boolean;
}

/** Runs steps in a browser tab, across page loads. The content script does the checking and the clicking. */
export class TabAdapter implements Adapter {
  tabId: number | null;
  /** When the last check said "I can't find": the controls the page has instead, best first. */
  lastCandidates: Candidate[] = [];
  private first = true;
  /** A step just ran: its click may start a navigation any moment now. */
  private ran = false;
  constructor(private o: TabAdapterOptions) { this.tabId = o.tabId ?? null; }

  async record(): Promise<Step[]> { return []; }

  /** Resolves when the tab finishes loading. checkNow: also resolve if it already has (not wanted right before a navigation starts). */
  private waitComplete(tabId: number, checkNow = true): Promise<void> {
    return new Promise((resolve, reject) => {
      const done = (fn: () => void) => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); fn(); };
      const on = (id: number, info: any) => { if (id === tabId && info.status === 'complete') done(resolve); };
      const t = setTimeout(() => done(() => reject(new Error('The page did not finish loading.'))), this.o.loadTimeoutMs ?? PAGE_LOAD_TIMEOUT_MS);
      chrome.tabs.onUpdated.addListener(on);
      if (checkNow) chrome.tabs.get(tabId).then((tab: any) => { if (tab.status === 'complete') done(resolve); }, () => done(() => reject(new Error('The tab was closed.'))));
    });
  }

  /** Resolves true if the tab starts a navigation within ms, false if not. */
  private navStarts(tabId: number, ms: number): Promise<boolean> {
    return new Promise((resolve) => {
      const done = (v: boolean) => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); resolve(v); };
      const on = (id: number, info: any) => { if (id === tabId && (info.status === 'loading' || typeof info.url === 'string')) done(true); };
      const t = setTimeout(() => done(false), ms);
      chrome.tabs.onUpdated.addListener(on);
      chrome.tabs.get(tabId).then((tab: any) => { if (tab.status === 'loading') done(true); }, () => done(false));
    });
  }

  /** Before the tab may be sent to a page: let a navigation that is running, or about to start, finish. Never navigate over it. */
  private async settleNav(tab: any): Promise<any> {
    const id = this.tabId!;
    const justRan = this.ran; this.ran = false;
    if (tab.status !== 'loading') {
      if (!justRan || !(await this.navStarts(id, this.o.navGraceMs ?? NAV_GRACE_MS))) return tab;
    }
    await this.waitComplete(id);
    try { return await chrome.tabs.get(id); } catch { throw new Error('The tab was closed.'); }
  }

  /** Makes sure a tab is on the step's page and loaded. */
  private async ensureTab(step: Step): Promise<void> {
    const url = typeof step.params.url === 'string' ? step.params.url : undefined;
    if (this.tabId !== null) {
      let tab: any;
      try { tab = await chrome.tabs.get(this.tabId); } catch { throw new Error('The tab was closed.'); }
      if (this.first && url && !same(tab.url, url)) {
        const other = (await chrome.tabs.query({})).find((t: any) => same(t.url, url));
        if (other) { this.tabId = other.id; this.o.onTab?.(other.id); tab = other; }
      }
      this.first = false;
      if (url && !same(tab.url, url)) tab = await this.settleNav(tab);
      this.ran = false;
      if (url && !same(tab.url, url)) {
        const wait = this.waitComplete(this.tabId, false); // listen before navigating
        wait.catch(() => {});
        await chrome.tabs.update(this.tabId, { url });
        await wait;
      } else if (tab.status !== 'complete') await this.waitComplete(this.tabId);
      return;
    }
    if (!url) throw new Error('I have no page to work on.');
    const found = this.o.background ? undefined : (await chrome.tabs.query({})).find((t: any) => same(t.url, url));
    const tab = found ?? (await chrome.tabs.create({ url, ...(this.o.background ? { active: false } : {}) }));
    this.tabId = tab.id; this.o.onTab?.(tab.id);
    if (tab.status !== 'complete' || !found) await this.waitComplete(tab.id).catch((e) => { if (!found) throw e; });
  }

  /** Gets the tab on the step's page, loaded, without checking or running anything. */
  open(step: Step): Promise<void> { return this.ensureTab(step); }

  async check(step: Step): Promise<CheckResult> {
    try { return await this.checkRaw(step); } catch (e) { throw new Error(plainLogged(e)); }
  }
  private async checkRaw(step: Step): Promise<CheckResult> {
    await this.ensureTab(step);
    if (this.o.mode === 'spot') return { ok: true };
    const r: CheckResult = await this.o.sendToTab(this.tabId!, { type: 'check', step });
    this.lastCandidates = !r.ok && Array.isArray((r as any).candidates) ? (r as any).candidates : [];
    const out: CheckResult = r.ok ? r : { ...r, reason: plainLogged(r.reason) };
    this.o.onCheck?.(step, out);
    return out;
  }

  async run(step: Step): Promise<void> {
    try { await this.runRaw(step); } catch (e) { throw new Error(plainLogged(e)); }
  }
  private async runRaw(step: Step): Promise<void> {
    const id = this.tabId!;
    try {
      if (this.o.mode === 'spot') {
        if (isFinal(step)) { this.o.onSpot?.(step, null, true); return; }
        const r = await this.o.sendToTab(id, { type: 'run-spot', step });
        this.o.onSpot?.(step, r?.hit ?? null);
      } else await this.o.sendToTab(id, { type: 'run', step });
    } catch (e) {
      // pressing a link can unload the page before it answers: fine if the tab is loading
      const tab: any = await chrome.tabs.get(id).catch(() => null);
      if (!tab || tab.status !== 'loading') throw e;
    }
    this.ran = true;
    await new Promise((r) => setTimeout(r, this.o.settleMs ?? 300));
    const tab: any = await chrome.tabs.get(id).catch(() => null);
    if (tab && tab.status === 'loading') await this.waitComplete(id);
  }

  async stop(): Promise<void> {
    if (this.tabId === null) return;
    try { await this.o.sendToTab(this.tabId, { type: 'stop' }); } catch { /* the page is gone or loading */ }
  }
}

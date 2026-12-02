import { Engine, type RunOutcome } from '../../../skeleton/src/engine.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';
import { describeStep } from './describe.js';
import { TabAdapter, PAGE_CHECK_TIMEOUT_MS } from './tab-adapter.js';
import { RUN_TIMEOUT_MS, STOP_TIMEOUT_MS } from '../../../skeleton/src/safety.js';
import { listJobs, saveJob } from './storage.js';

const isWeb = (u?: string) => !!u && /^https?:\/\//.test(u);

/** The service worker's brain. background.ts wires it to chrome.runtime. */
export function createBg() {
  /** Sends to a tab's content script, injecting it first if the page was open before the extension was loaded. */
  async function sendToTab(tabId: number, msg: any): Promise<any> {
    try {
      return await chrome.tabs.sendMessage(tabId, msg);
    } catch {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
      return chrome.tabs.sendMessage(tabId, msg);
    }
  }
  const tell = (msg: any) => { try { void Promise.resolve(chrome.runtime.sendMessage(msg)).catch(() => {}); } catch { /* panel closed */ } };

  /** Steps arrive close together: handle them one at a time so none is lost. */
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(f: () => Promise<T>): Promise<T> => { const p = chain.then(f, f); chain = p.catch(() => {}); return p; };

  interface Teach { tabId: number; steps: Step[]; startedAt: number }
  const getTeach = async (): Promise<Teach | null> => (await chrome.storage.local.get('teach')).teach ?? null;
  const setTeach = (t: Teach | null) => (t ? chrome.storage.local.set({ teach: t }) : chrome.storage.local.remove('teach'));

  async function teachStart() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab || !isWeb(tab.url)) return { ok: false, reason: 'Open a website first, then press Teach a job.' };
    await setTeach({ tabId: tab.id, steps: [], startedAt: Date.now() });
    await sendToTab(tab.id, { type: 'teach-on', startAt: 0 });
    return { ok: true };
  }
  async function teachEnd(save?: { name: string; by: string }) {
    const t = await getTeach();
    if (!t) return { ok: false, reason: 'Nothing is being taught.' };
    try { await sendToTab(t.tabId, { type: 'teach-off' }); } catch { /* the tab is gone */ }
    await setTeach(null);
    if (!save) return { ok: true };
    const name = save.name.trim();
    if (!name) return { ok: false, reason: 'Give the job a name.' };
    if (t.steps.length === 0) return { ok: false, reason: 'No steps were taught.' };
    const skill: Skill = {
      version: 1, id: `ext-${Date.now().toString(36)}`, name, spokenLabel: name, kind: 'screen', steps: t.steps,
      taught: { by: save.by.trim() || 'a helper', at: new Date().toISOString(), seconds: Math.round((Date.now() - t.startedAt) / 1000) },
    };
    await saveJob(skill);
    return { ok: true, skill };
  }

  let current: { engine: Engine; adapter: TabAdapter; name: string } | null = null;
  const settleMs = { value: 300 };

  /** Runs a job in a tab. The Engine does the check before every step, timeouts and plain reasons. */
  async function runJob(skill: Skill, o: { tabId?: number } = {}): Promise<RunOutcome> {
    if (current) return { status: 'busy', log: [] };
    await chrome.alarms.create('sio-keepalive', { periodInMinutes: 0.4 });
    let n = 0;
    const adapter: TabAdapter = new TabAdapter({
      sendToTab, tabId: o.tabId, settleMs: settleMs.value,
      onTab: (id) => { void sendToTab(id, { type: 'run-state', running: true, name: skill.name }).catch(() => {}); },
      onCheck: (step, r) => { n += 1; tell({ type: 'check', n, total: skill.steps.length, text: describeStep(step), result: r.ok ? 'ok' : r.reason }); },
    });
    const say = (text: string) => {
      tell({ type: 'status', text });
      if (adapter.tabId !== null) void sendToTab(adapter.tabId, { type: 'say', text }).catch(() => {});
    };
    const engine = new Engine(adapter, { speak: say }, { check: PAGE_CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS });
    current = { engine, adapter, name: skill.name };
    if (o.tabId !== undefined) void sendToTab(o.tabId, { type: 'run-state', running: true, name: skill.name }).catch(() => {});
    tell({ type: 'run-start', name: skill.name, total: skill.steps.length });
    try {
      const out = await engine.run(skill);
      tell({ type: 'run-end', status: out.status, reason: out.status === 'failed' ? out.reason : '' });
      return out;
    } finally {
      const last = adapter.tabId;
      current = null;
      if (last !== null) void sendToTab(last, { type: 'run-state', running: false }).catch(() => {});
      await chrome.alarms.clear('sio-keepalive');
    }
  }

  /** STOP: works from anywhere, any time. */
  async function stopRun() { await current?.engine.stop(); }

  async function handle(msg: any, sender: any = {}): Promise<any> {
    switch (msg?.type) {
      case 'teach-start': return teachStart();
      case 'teach-save': return teachEnd({ name: String(msg.name ?? ''), by: String(msg.by ?? '') });
      case 'teach-cancel': return teachEnd();
      case 'teach-state': { const t = await getTeach(); return { teaching: !!t, steps: t?.steps ?? [] }; }
      case 'step-recorded': return queue(async () => {
        const t = await getTeach();
        if (!t || sender.tab?.id !== t.tabId) return undefined;
        t.steps.push(msg.step);
        await setTeach(t);
        tell({ type: 'teach-update', lines: t.steps.map(describeStep) });
        return { ok: true };
      });
      case 'run-job': {
        const job = (await listJobs()).find((j) => j.id === msg.id);
        if (!job) return { status: 'failed', reason: "I can't find that job." };
        let tabId = msg.tabId ?? sender.tab?.id;
        if (tabId === undefined) { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (t && isWeb(t.url)) tabId = t.id; }
        const out = await runJob(job, { tabId });
        return { status: out.status };
      }
      case 'stop': await stopRun(); return { ok: true };
      case 'note': tell({ type: 'note', text: String(msg.text) }); return undefined;
      case 'hello': {
        const t = await getTeach();
        if (t && sender.tab?.id === t.tabId) return { teaching: true, startAt: t.steps.length };
        if (current && current.adapter.tabId === sender.tab?.id) return { running: true, name: current.name };
        return {};
      }
      default: return undefined;
    }
  }
  return { handle, sendToTab, tell, runJob, stopRun, settleMs };
}

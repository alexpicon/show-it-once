import { Engine, type LogEntry, type RehearseOutcome, type RunOutcome } from '../../../skeleton/src/engine.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';
import { describeStep } from './describe.js';
import { TabAdapter, PAGE_CHECK_TIMEOUT_MS } from './tab-adapter.js';
import { RUN_TIMEOUT_MS, STOP_TIMEOUT_MS } from '../../../skeleton/src/safety.js';
import { deleteCheck, deleteJob, getChecks, getSettings, listJobs, saveJob, setCheck } from './storage.js';
import { logicPick, type Candidate } from './suggest.js';
import { plainReason, plainLogged } from './plain-reason.js';
import { sumPresses } from './presses.js';
import { MORNING_ALARM, DAY_MS, nextRunAt, withFinal } from './rehearsal.js';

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
  const WRONG_TAB = "You're clicking in a different tab. Go back to the page you started on.";
  const NOT_CAUGHT = "I didn't catch that. Reload the page and press Teach a job again.";
  const catchMs = { value: 2000 };
  const tell = (msg: any) => { try { void Promise.resolve(chrome.runtime.sendMessage(msg)).catch(() => {}); } catch { /* panel closed */ } };

  /** Steps arrive close together: handle them one at a time so none is lost. */
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(f: () => Promise<T>): Promise<T> => { const p = chain.then(f, f); chain = p.catch(() => {}); return p; };

  interface Teach { tabId: number; steps: Step[]; startedAt: number; /** presses by hand, per step id, counted on the real page while teaching */ presses?: Record<string, number>; /** the page's new text after the last step: a guess for the job's success */ success?: string | null; /** Fix it: only the first step taught replaces step `index` of this job */ fix?: { jobId: string; index: number } }
  const getTeach = async (): Promise<Teach | null> => (await chrome.storage.local.get('teach')).teach ?? null;
  const setTeach = (t: Teach | null) => (t ? chrome.storage.local.set({ teach: t }) : chrome.storage.local.remove('teach'));

  async function teachStart() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab || !isWeb(tab.url)) return { ok: false, reason: 'Open a website first, then press Teach a job.' };
    await setTeach({ tabId: tab.id, steps: [], startedAt: Date.now() });
    // only ok once the page itself says it is recording; a stale or missing copy gets one fresh injection
    const ask = async (): Promise<boolean> => { try { return (await chrome.tabs.sendMessage(tab.id, { type: 'teach-on', startAt: 0 }))?.recording === true; } catch { return false; } };
    if (!(await ask())) {
      try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }); } catch { /* not allowed on this page */ }
      if (!(await ask())) { await setTeach(null); return { ok: false, reason: "I can't record on this page. Reload the page and try again." }; }
    }
    return { ok: true };
  }
  async function teachEnd(save?: { name: string; by: string; finals?: number[]; success?: string | null }) {
    const t = await getTeach();
    if (!t) return { ok: false, reason: 'Nothing is being taught.' };
    // check first: a Save that is refused keeps the teaching. Only Cancel or a real save clears it.
    const name = save?.name.trim() ?? '';
    if (save && !name) return { ok: false, reason: 'Give the job a name.' };
    if (save && t.steps.length === 0) return { ok: false, reason: 'No steps were taught.' };
    try { await sendToTab(t.tabId, { type: 'teach-off' }); } catch { /* the tab is gone */ }
    await setTeach(null);
    if (!save) return { ok: true };
    // the last step is final unless the helper chose which steps are
    const finals = new Set(Array.isArray(save.finals) ? save.finals : [t.steps.length - 1]);
    const steps = t.steps.map((st, i) => { const { final: _drop, ...rest } = st; return finals.has(i) ? { ...rest, final: true } : rest; });
    const skill: Skill = {
      version: 1, id: `ext-${Date.now().toString(36)}`, name, spokenLabel: name, kind: 'screen', steps,
      taught: { by: save.by.trim() || 'a helper', at: new Date().toISOString(), seconds: Math.round((Date.now() - t.startedAt) / 1000) },
    };
    // the helper's own text wins (null = None); with no answer from the panel the page's guess is used
    const byHand = sumPresses(steps, t.presses ?? {});
    if (byHand !== null) skill.byHand = byHand;
    const proof = (save.success !== undefined ? save.success : t.success ?? null)?.trim();
    if (proof) skill.success = { text: proof };
    await saveJob(skill);
    return { ok: true, skill };
  }

  let current: { engine: Engine; adapter: TabAdapter; name: string } | null = null;
  const settleMs = { value: 300 };

  /** Runs a job in a tab. The Engine does the check before every step, timeouts and plain reasons. */
  async function runJob(skill: Skill, o: { tabId?: number } = {}): Promise<RunOutcome> {
    // claim the slot before any await, so two quick requests cannot start two engines
    if (current || rehearsing || fixEngine) {
      const reason = current ? 'A job is already running.' : 'I am checking your jobs. Try again in a moment.';
      tell({ type: 'status', text: reason });
      if (o.tabId !== undefined) void sendToTab(o.tabId, { type: 'say', text: reason }).catch(() => {});
      return { status: 'busy', reason, log: [] } as unknown as RunOutcome;
    }
    let n = 0;
    const counted: Record<string, number> = {};
    const adapter: TabAdapter = new TabAdapter({
      sendToTab, tabId: o.tabId, settleMs: settleMs.value,
      onTab: (id) => { void sendToTab(id, { type: 'run-state', running: true, name: skill.name }).catch(() => {}); },
      onCheck: (step, r) => { if (r.ok && typeof (r as any).presses === 'number') counted[step.id] = (r as any).presses; n = skill.steps.findIndex((x) => x.id === step.id) + 1; tell({ type: 'check', n, total: skill.steps.length, text: describeStep(step), result: r.ok ? 'ok' : plainReason(r.reason) }); },
    });
    const say = (text: string) => {
      // a job with a proof says "Done" only after it has checked the page
      if (skill.success && text === `Done. ${skill.name}`) return;
      tell({ type: 'status', text });
      if (adapter.tabId !== null) void sendToTab(adapter.tabId, { type: 'say', text }).catch(() => {});
    };
    const engine = new Engine(adapter, { speak: say }, { check: PAGE_CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS });
    current = { engine, adapter, name: skill.name };
    await chrome.alarms.create('sio-keepalive', { periodInMinutes: 0.4 });
    // remembered outside memory: a restarted worker can tell that this job was cut off
    await chrome.storage.session.set({ running: { id: skill.id, name: skill.name, tabId: o.tabId ?? null } });
    if (o.tabId !== undefined) void sendToTab(o.tabId, { type: 'run-state', running: true, name: skill.name }).catch(() => {});
    tell({ type: 'run-start', name: skill.name, total: skill.steps.length });
    try {
      if ((await getSettings()).compare) await spotPass(skill, o.tabId, adapter);
      let steps = skill.steps;
      const log: LogEntry[] = [];
      for (;;) {
        const out = await engine.run({ ...skill, steps });
        log.push(...out.log);
        if (out.status === 'done' && skill.success && adapter.tabId !== null) {
          const proof = await waitForProof(adapter.tabId, skill.success.text, (await getSettings()).successSecs * 1000);
          if (proof === 'found') {
            const text = `Done: ${skill.name}. I checked: the page says ${skill.success.text}.`;
            say(text);
            const hand = await refreshByHand(skill, counted);
            void sendToTab(adapter.tabId, { type: 'proof', title: `Done: ${skill.name}`, check: skill.success.text, hand: hand ?? null }).catch(() => {});
            tell({ type: 'run-end', status: 'done', reason: '', message: text });
            return { ...out, log } as RunOutcome;
          }
          if (proof === 'stopped') { tell({ type: 'run-end', status: 'stopped', reason: '' }); return { status: 'stopped', log }; }
          const why = `${skill.name} didn't finish. The page still doesn't say "${skill.success.text}"`;
          tell({ type: 'status', text: why });
          void sendToTab(adapter.tabId, { type: 'run-state', running: false }).catch(() => {});
          const pick = await askChoice(adapter.tabId, why, false, { title: `${skill.name} didn't finish`, ids: ['retry', 'tell', 'stop'] });
          if (pick === 'retry') { steps = skill.steps; void sendToTab(adapter.tabId, { type: 'run-state', running: true, name: skill.name }).catch(() => {}); continue; }
          if (pick === 'tell') {
            if ((await tellHelper(skill.name, why, undefined, say)) !== 'failed') say('I told your helper.');
            tell({ type: 'run-end', status: 'failed', reason: why, message: why });
            return { status: 'failed', reason: why, log };
          }
          tell({ type: 'run-end', status: 'stopped', reason: '' });
          return { status: 'stopped', log };
        }
        if (out.status !== 'failed') {
          if (out.status === 'done') {
            const hand = await refreshByHand(skill, counted);
            if (hand && adapter.tabId !== null) void sendToTab(adapter.tabId, { type: 'proof', title: `Done: ${skill.name}`, check: null, hand }).catch(() => {});
          }
          tell({ type: 'run-end', status: out.status, reason: '' });
          return { ...out, log } as RunOutcome;
        }
        // a step failed: the user picks what happens next, on the scanning menu
        const at = Math.max(0, out.log.length - 1);
        const canSkip = at < steps.length - 1;
        if (adapter.tabId !== null) void sendToTab(adapter.tabId, { type: 'run-state', running: false }).catch(() => {});
        const choice = await askChoice(adapter.tabId, out.reason, canSkip);
        if (choice === 'retry' || choice === 'skip') {
          steps = steps.slice(choice === 'retry' ? at : at + 1);
          if (adapter.tabId !== null) void sendToTab(adapter.tabId, { type: 'run-state', running: true, name: skill.name }).catch(() => {});
          continue;
        }
        if (choice === 'tell') {
          // a step that could not be found: keep the look-alikes with the failed check, and say what looks like the new one
          const cands = adapter.lastCandidates, sid = out.log.at(-1)?.stepId;
          let note: string | undefined;
          if (cands.length && sid && /^I can't find /.test(out.reason)) {
            const prev = (await getChecks())[skill.id], at = Date.now();
            await setCheck(skill.id, { at, ok: false, reason: out.reason, stepId: sid, since: prev && !prev.ok ? prev.since : at, candidates: cands });
            note = suggestionText(skill, sid, cands) ?? undefined;
          }
          if ((await tellHelper(skill.name, out.reason, note, say)) !== 'failed') say('I told your helper.');
          tell({ type: 'run-end', status: 'failed', reason: out.reason });
          return { status: 'failed', reason: out.reason, log };
        }
        tell({ type: 'run-end', status: 'stopped', reason: '' });
        return { status: 'stopped', log };
      }
    } finally {
      const last = adapter.tabId;
      current = null;
      if (last !== null) void sendToTab(last, { type: 'run-state', running: false }).catch(() => {});
      await chrome.alarms.clear('sio-keepalive');
      await chrome.storage.session.remove('running');
    }
  }

  /** A rehearsal: opens the job in a background tab, runs only the safe steps, only checks the final ones, then closes the tab. */
  let rehearsing: Engine | null = null;
  async function rehearseJob(skill: Skill): Promise<RehearseOutcome> {
    if (current || rehearsing) return { status: 'busy', log: [] };
    const adapter = new TabAdapter({ sendToTab, background: true, settleMs: settleMs.value });
    const engine = new Engine(adapter, { speak: () => {} }, { check: PAGE_CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS });
    rehearsing = engine;
    // Space and Escape on the pages the person has open stop the rehearsal
    const watchers = (await chrome.tabs.query({ active: true })).filter((t: any) => isWeb(t.url)).map((t: any) => t.id as number);
    for (const id of watchers) void sendToTab(id, { type: 'rehearse-guard', on: true }).catch(() => {});
    try {
      const out = await engine.rehearse(withFinal(skill));
      return out.status === 'broken' && adapter.lastCandidates.length ? { ...out, candidates: adapter.lastCandidates } as RehearseOutcome : out;
    }
    finally {
      rehearsing = null;
      for (const id of watchers) void sendToTab(id, { type: 'rehearse-guard', on: false }).catch(() => {});
      if (adapter.tabId !== null) { try { await chrome.tabs.remove(adapter.tabId); } catch { /* already closed */ } }
    }
  }

  /** "<job> broke: <Old> is now <New>? Fix it in one tap." when the best guess is good enough, else null. */
  function suggestionText(skill: Skill, stepId: string, cands: Candidate[]): string | null {
    const pick = logicPick(cands);
    const to = pick && cands.find((c) => c.id === pick.id);
    const from = skill.steps.find((x) => x.id === stepId)?.params.name;
    return to && typeof from === 'string' ? `${skill.name} broke: ${from} is now ${to.name}? Fix it in one tap.` : null;
  }

  /** Rehearses one job and keeps what it found (last check, and when it first broke). */
  async function checkJob(skill: Skill): Promise<RehearseOutcome> {
    const out = await rehearseJob(skill);
    if ((out.status === 'ok' || out.status === 'broken') && (await listJobs()).some((j) => j.id === skill.id)) {
      const at = Date.now();
      const prev = (await getChecks())[skill.id];
      const cands: Candidate[] = out.status === 'broken' ? (out as { candidates?: Candidate[] }).candidates ?? [] : [];
      await setCheck(skill.id, out.status === 'ok'
        ? { at, ok: true, reason: '', stepId: '', since: at }
        : { at, ok: false, reason: out.reason, stepId: out.stepId, since: prev && !prev.ok ? prev.since : at, ...(cands.length ? { candidates: cands } : {}) });
      // tell the helper first: before the person finds out by a job failing
      if (out.status === 'broken') await tellHelper(skill.name, out.reason, suggestionText(skill, out.stepId, cands) ?? `${skill.name} broke: ${out.reason} Fix it?`);
    }
    return out;
  }
  /** The only code that deletes a job. A run or a morning check never calls it. */
  async function removeJob(id: string): Promise<{ ok: boolean; name?: string; reason?: string }> {
    const job = (await listJobs()).find((j) => j.id === id);
    if (!job) return { ok: false, reason: "I can't find that job." };
    if (current || rehearsing || fixEngine) return { ok: false, reason: 'I am busy. Try again in a moment.' };
    await deleteJob(id); await deleteCheck(id);
    // the morning check is one daily alarm for all jobs: with none left there is nothing to check
    if ((await listJobs()).length === 0) await chrome.alarms.clear(MORNING_ALARM);
    return { ok: true, name: job.name };
  }
  /** Every job, one after another. */
  async function rehearseAll(): Promise<Array<{ id: string; status: string }>> {
    const results: Array<{ id: string; status: string }> = [];
    tell({ type: 'rehearse-state', text: 'Checking my jobs…' });
    try { for (const job of await listJobs()) results.push({ id: job.id, status: (await checkJob(job)).status }); }
    finally { tell({ type: 'rehearse-state', text: '' }); }
    return results;
  }
  /** One alarm, once a day at the set time. Set again each time so a changed time or a clock change is picked up. */
  async function scheduleMorning() {
    const { rehearseAt } = await getSettings();
    // already set for this time of day: leave it, so a restart does not push the alarm back
    const have = await chrome.alarms.get(MORNING_ALARM);
    if (have && have.periodInMinutes === DAY_MS / 60000 && typeof have.scheduledTime === 'number') {
      const want = new Date(nextRunAt(rehearseAt, new Date())), at = new Date(have.scheduledTime);
      if (at.getHours() === want.getHours() && at.getMinutes() === want.getMinutes()) return;
    }
    await chrome.alarms.create(MORNING_ALARM, { when: nextRunAt(rehearseAt, new Date()), periodInMinutes: DAY_MS / 60000 });
  }
  async function onAlarm(a: { name: string }) {
    if (a.name !== MORNING_ALARM) return;
    await scheduleMorning();
    await rehearseAll();
  }
  /** Listeners for the morning check. background.ts calls this once. */
  function install() {
    chrome.alarms.onAlarm.addListener((a: any) => { void onAlarm(a); });
    chrome.storage.onChanged?.addListener((c: any) => { if ((c.settings && c.settings.newValue?.rehearseAt !== c.settings.oldValue?.rehearseAt) || (c.jobs && (c.jobs.newValue?.length ?? 0) > (c.jobs.oldValue?.length ?? 0))) void scheduleMorning(); });
    // a keepalive port from a page or the panel holds the worker open while a job runs; nothing to do with it
    chrome.runtime.onConnect?.addListener(() => {});
    void scheduleMorning();
    void reportCutOff();
  }
  /** The worker was restarted while a job ran: say so, and clear the leftover screens. */
  async function reportCutOff() {
    const { running } = await chrome.storage.session.get('running');
    if (!running) return;
    await chrome.storage.session.remove('running');
    const text = `${running.name} was cut off. The browser stopped my helper. Please start it again.`;
    tell({ type: 'status', text }); tell({ type: 'run-end', status: 'stopped', reason: '' });
    if (typeof running.tabId === 'number') {
      void sendToTab(running.tabId, { type: 'run-state', running: false }).catch(() => {});
      void sendToTab(running.tabId, { type: 'choices-off' }).catch(() => {});
      void sendToTab(running.tabId, { type: 'say', text }).catch(() => {});
    }
    await tellHelper(running.name, text, text);
  }

  /** Fix it: runs the safe steps before the broken one, opens that page and asks the helper to show only that step again. */
  let fixEngine: Engine | null = null;
  async function fixStart(id: string) {
    const job = (await listJobs()).find((j) => j.id === id);
    const c = (await getChecks())[id];
    const index = job && c && !c.ok ? job.steps.findIndex((s) => s.id === c.stepId) : -1;
    if (!job || index < 0) return { ok: false, reason: 'This job is not broken, so there is nothing to fix.' };
    if (current || rehearsing || fixEngine || await getTeach()) return { ok: false, reason: 'I am busy. Try again in a moment.' };
    const t0 = Date.now();
    tell({ type: 'fix-state', text: 'Opening the page…' });
    const adapter = new TabAdapter({ sendToTab, settleMs: settleMs.value });
    const engine = new Engine(adapter, { speak: () => {} }, { check: PAGE_CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS });
    fixEngine = engine;
    try {
      const before = await engine.rehearse({ ...job, steps: job.steps.slice(0, index) });
      if (before.status === 'broken') { tell({ type: 'fix-state', text: '' }); return { ok: false, reason: `An earlier step is broken too. ${before.reason}` }; }
      if (before.status !== 'ok') { tell({ type: 'fix-state', text: '' }); return { ok: false, reason: 'Stopped.' }; }
      const step = job.steps[index];
      await adapter.open(step);
      await setTeach({ tabId: adapter.tabId!, steps: [], startedAt: t0, fix: { jobId: id, index } });
      await sendToTab(adapter.tabId!, { type: 'teach-on', startAt: 0 });
      const text = `Show me ${String(step.params.name ?? 'this step')} again`;
      tell({ type: 'fix-state', text, teaching: true });
      void sendToTab(adapter.tabId!, { type: 'say', text }).catch(() => {});
      return { ok: true };
    } catch (e) {
      tell({ type: 'fix-state', text: '' });
      return { ok: false, reason: e instanceof Error && e.message ? plainLogged(e) : 'I could not open the page.' };
    } finally { fixEngine = null; }
  }
  /** The one step was shown: replace just that step, rehearse the whole job again, and say how long it took. */
  async function fixFinish(t: Teach, shown: Step) {
    await setTeach(null);
    try { await sendToTab(t.tabId, { type: 'teach-off' }); } catch { /* the tab is gone */ }
    const job = (await listJobs()).find((j) => j.id === t.fix!.jobId);
    if (!job) return;
    const old = job.steps[t.fix!.index];
    const fresh: Step = { ...shown, id: old.id, ...(old.final ? { final: true } : {}) };
    await finishFix({ ...job, steps: job.steps.map((s, i) => (i === t.fix!.index ? fresh : s)) }, t.startedAt);
  }
  /** Saves the fixed job, rehearses all of it again and tells the panel how it went. */
  async function finishFix(fixed: Skill, startedAt: number) {
    await saveJob(fixed);
    tell({ type: 'fix-state', text: 'Checking the whole job…' });
    const out = await checkJob(fixed);
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    tell({ type: 'fix-done', ok: out.status === 'ok', seconds, reason: out.status === 'broken' ? out.reason : out.status === 'ok' ? '' : 'I could not check it just now.' });
  }
  /** "Use <New>": only that step's target changes (its name, spot and look). Final, URL, id and every other step stay. Nothing is pressed for the suggestion itself. */
  async function fixUse(id: string, candidateId: string) {
    const job = (await listJobs()).find((j) => j.id === id);
    const c = (await getChecks())[id];
    const index = job && c && !c.ok ? job.steps.findIndex((s) => s.id === c.stepId) : -1;
    const cand = c?.candidates?.find((x) => x.id === candidateId);
    if (!job || index < 0 || !cand) return { ok: false, reason: 'This job is not broken, so there is nothing to fix.' };
    if (current || rehearsing || fixEngine || await getTeach()) return { ok: false, reason: 'I am busy. Try again in a moment.' };
    const t0 = Date.now();
    const old = job.steps[index];
    const { icon: _i, before: _b, after: _a, index: _x, ...keep } = (old.expect ?? {}) as Record<string, any>;
    const expect = { ...keep, name: cand.name, ...(cand.icon ? { icon: cand.icon } : {}), ...(cand.before ? { before: cand.before } : {}), ...(cand.after ? { after: cand.after } : {}), index: cand.index };
    const fresh: Step = { ...old, params: { ...old.params, name: cand.name, ...(cand.x !== undefined && cand.y !== undefined ? { x: cand.x, y: cand.y } : {}) }, expect };
    await finishFix({ ...job, steps: job.steps.map((s, i) => (i === index ? fresh : s)) }, t0);
    return { ok: true };
  }

  /** A successful run counted the presses again on the real pages: keep the fresh number on the job. Returns it (or the old one). */
  async function refreshByHand(skill: Skill, counted: Record<string, number>): Promise<number | undefined> {
    const n = sumPresses(skill.steps, counted);
    if (n === null) return skill.byHand;
    const latest = (await listJobs()).find((j) => j.id === skill.id);
    if (latest && latest.byHand !== n) await saveJob({ ...latest, byHand: n });
    return n;
  }
  /** After the steps: wait for the page to say the text. Survives a page change. 'stopped' if STOP came. */
  let proofStop: (() => void) | null = null;
  async function waitForProof(tabId: number, text: string, ms: number): Promise<'found' | 'missing' | 'stopped'> {
    let stopped = false;
    proofStop = () => { stopped = true; };
    const end = Date.now() + ms;
    try {
      while (!stopped && Date.now() < end) {
        try {
          const r = await sendToTab(tabId, { type: 'wait-text', text, ms: end - Date.now() });
          if (r?.found) return 'found';
          if (r?.stopped || stopped) return 'stopped';
          if (r && r.found === false) return 'missing';
        } catch { /* the page is changing: look again in a moment */ }
        await new Promise((r) => setTimeout(r, 200));
      }
      return stopped ? 'stopped' : 'missing';
    } finally { proofStop = null; }
  }

  type Choice = 'retry' | 'skip' | 'tell' | 'stop';
  let pending: ((c: Choice) => void) | null = null;
  const CHOICE_LABELS: Record<string, string> = { retry: 'Try again', skip: 'Skip this step', tell: 'Tell my helper', stop: 'Stop' };

  /** Shows and speaks the three choices on the page's scanning menu (and as buttons in the panel). */
  function askChoice(tabId: number | null, reason: string, canSkip: boolean, o: { title?: string; ids?: string[] } = {}): Promise<Choice> {
    const ids = o.ids ?? ['retry', ...(canSkip ? ['skip'] : []), 'tell'];
    const options = ids.map((id) => ({ id, label: CHOICE_LABELS[id] }));
    return new Promise<Choice>((resolve) => {
      pending = (c) => {
        pending = null;
        if (tabId !== null) void sendToTab(tabId, { type: 'choices-off' }).catch(() => {});
        tell({ type: 'choices-off' });
        resolve(c);
      };
      if (tabId !== null) void sendToTab(tabId, { type: 'choices', reason, options, title: o.title }).catch(() => {});
      tell({ type: 'choices', reason, options });
    });
  }

  /** Tell my helper: a Chrome notification, and (only if a topic is set) the job name and reason to ntfy.sh. Nothing else is sent. */
  const NTFY_FAILED = "I couldn't reach your helper's phone. I showed a notification instead.";
  const ntfyMs = { value: 5000 };
  async function tellHelper(job: string, reason: string, text?: string, say?: (t: string) => void): Promise<'ok' | 'off' | 'failed'> {
    const message = text ?? `${job}: ${plainReason(reason)}`;
    try {
      await chrome.notifications.create(`sio-${Date.now()}`, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title: 'Show It Once needs help', message, priority: 2 });
    } catch { /* the notification is best effort */ }
    const { ntfyTopic } = await getSettings();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(ntfyTopic)) return 'off';
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ntfyMs.value);
    try {
      const res = await fetch(`https://ntfy.sh/${ntfyTopic}`, { method: 'POST', body: message, signal: ctl.signal });
      if (res && res.ok === false) throw new Error('ntfy said no');
      return 'ok';
    } catch {
      // offline or too slow: the notification already showed
      tell({ type: 'status', text: NTFY_FAILED }); say?.(NTFY_FAILED);
      return 'failed';
    } finally { clearTimeout(timer); }
  }

  /** Compare option: replay by stored click points first (no checks), and report what each click hit. */
  async function spotPass(skill: Skill, tabId: number | undefined, ours: TabAdapter) {
    const rows: Array<{ n: number; text: string; result: string }> = [];
    const spot = new TabAdapter({
      sendToTab, tabId, mode: 'spot', settleMs: settleMs.value,
      onSpot: (step, hit, skipped) => {
        const want = String(step.params.name ?? '');
        if (skipped) { rows.push({ n: skill.steps.findIndex((x) => x.id === step.id) + 1, text: describeStep(step), result: 'Skipped: final step' }); return; }
        const ok = hit !== null && hit.toLowerCase() === want.toLowerCase();
        rows.push({ n: skill.steps.findIndex((x) => x.id === step.id) + 1, text: describeStep(step), result: ok ? `✓ Hit ${want}` : hit === null ? '✗ Clicked nothing' : `✗ Clicked ${hit}, not ${want}` });
      },
    });
    const eng = new Engine(spot, { speak: () => {} }, { check: PAGE_CHECK_TIMEOUT_MS, run: RUN_TIMEOUT_MS, stop: STOP_TIMEOUT_MS });
    spotEngine = eng;
    try { await eng.run(withFinal(skill)); } finally { spotEngine = null; }
    if (spot.tabId !== null && ours.tabId === null) ours.tabId = spot.tabId;
    tell({ type: 'compare-spot', rows });
  }
  let spotEngine: Engine | null = null;

  /** STOP: works from anywhere, any time. */
  async function stopRun() { pending?.('stop'); proofStop?.(); await fixEngine?.stop(); await rehearsing?.stop(); await spotEngine?.stop(); await current?.engine.stop(); }

  async function handle(msg: any, sender: any = {}): Promise<any> {
    switch (msg?.type) {
      case 'teach-start': return teachStart();
      case 'teach-save': return teachEnd({ name: String(msg.name ?? ''), by: String(msg.by ?? ''), finals: Array.isArray(msg.finals) ? msg.finals.map(Number) : undefined, success: typeof msg.success === 'string' || msg.success === null ? msg.success : undefined });
      case 'teach-cancel': return teachEnd();
      case 'teach-state': { const t = await getTeach(); return { teaching: !!t && !t.fix, success: t?.success ?? null, steps: t?.steps ?? [], lines: (t?.steps ?? []).map(describeStep) }; }
      case 'step-recorded': return queue(async () => {
        const t = await getTeach();
        if (!t) return undefined;
        if (sender.tab?.id !== t.tabId) { tell({ type: 'note', text: WRONG_TAB }); return undefined; }
        if (t.fix) { await fixFinish(t, msg.step); return { ok: true }; }
        t.steps.push(msg.step);
        if (typeof msg.presses === 'number') t.presses = { ...(t.presses ?? {}), [msg.step.id]: msg.presses };
        await setTeach(t);
        tell({ type: 'teach-update', lines: t.steps.map(describeStep) });
        return { ok: true };
      });
      case 'success-guess': return queue(async () => {
        const t = await getTeach();
        if (!t || t.fix || sender.tab?.id !== t.tabId) return undefined;
        t.success = typeof msg.text === 'string' && msg.text ? msg.text : null;
        await setTeach(t);
        tell({ type: 'success-guess', text: t.success });
        return { ok: true };
      });
      case 'teach-click': {
        // the first click on a named control must show up as a step soon, or the page is not really recording
        const t = await getTeach();
        if (!t || t.fix || t.steps.length > 0 || sender.tab?.id !== t.tabId) return undefined;
        const id = t.tabId;
        setTimeout(() => { void (async () => { const n = await getTeach(); if (n && !n.fix && n.tabId === id && n.steps.length === 0) tell({ type: 'note', text: NOT_CAUGHT }); })(); }, catchMs.value);
        return { ok: true };
      }
      case 'run-job': {
        const job = (await listJobs()).find((j) => j.id === msg.id);
        if (!job) return { status: 'failed', reason: "I can't find that job." };
        let tabId = msg.tabId ?? sender.tab?.id;
        if (tabId === undefined) { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (t && isWeb(t.url)) tabId = t.id; }
        const out = await runJob(job, { tabId });
        return { status: out.status, ...('reason' in out && out.reason ? { reason: out.reason } : {}) };
      }
      case 'rehearse-job': {
        const job = (await listJobs()).find((j) => j.id === msg.id);
        return job ? checkJob(job) : { status: 'broken', reason: "I can't find that job.", log: [] };
      }
      case 'broken-picked': {
        const job = (await listJobs()).find((j) => j.id === msg.id);
        const c = job ? (await getChecks())[job.id] : undefined;
        if (job && c && !c.ok) await tellHelper(job.name, c.reason, `${job.name} needs a fix: ${c.reason} It was just picked. Fix it?`, sender.tab?.id !== undefined ? (t) => { void sendToTab(sender.tab.id, { type: 'say', text: t }).catch(() => {}); } : undefined);
        return { ok: true };
      }
      case 'fix-start': return fixStart(String(msg.id));
      case 'fix-use': return fixUse(String(msg.id), String(msg.candidateId));
      case 'delete-job': return removeJob(String(msg.id));
      case 'rehearse-all': return { results: await rehearseAll() };
      case 'choice': pending?.(String(msg.id) as Choice); return { ok: true };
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
  return { handle, install, onAlarm, scheduleMorning, rehearseAll, reportCutOff, ntfyMs, checkJob, sendToTab, tell, runJob, rehearseJob, stopRun, settleMs, catchMs };
}

import { ScreenAdapter, setValue } from '../../screen-helper/src/adapter.js';
import { nameOf, roleOf } from '../../screen-helper/src/a11y.js';
import { isSensitiveField, isTextField } from '../../screen-helper/src/recorder.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';
import type { Speech } from '../../../skeleton/src/speech.js';
import type { JobCheck } from './rehearsal.js';
import { Overlay } from './overlay.js';
import { DEFAULT_SETTINGS, type Settings } from './storage.js';
import { newText, pageSays, snapshot } from './proof.js';
import { pressesForStep } from './presses.js';
import { collectCandidates, traitsForStep } from './suggest.js';

/** How long after the last taught step the page is read for its "success" text. Tests shorten it. */
export const successDelay = { ms: 700 };

export interface ContentEnv {
  doc: Document;
  /** Sends a message to the service worker. */
  send(msg: any): Promise<any>;
  speech: Speech;
  url(): string;
  /** Hold a connection to the service worker open while a job runs, so it does not fall asleep. */
  keepAlive?(on: boolean): void;
}

/** True where Space and Escape belong to the person typing. */
function typing(target: EventTarget | null): boolean {
  const t = target as HTMLElement | null;
  if (!t || !t.tagName) return false;
  return isTextField(t) || t.isContentEditable === true || t.tagName === 'SELECT';
}

/** Everything the content script does on one page. content.ts wires it to chrome; tests wire it to a fake. */
export function createContent(env: ContentEnv) {
  const { doc } = env;
  const adapter = new ScreenAdapter(doc);
  let teacher: ScreenAdapter | null = null;
  let switchOn = false;
  let running: { name: string } | null = null;
  let choicesOpen = false;
  /** false until init has asked the worker what is going on: until then any Space or Escape counts as STOP */
  let ready = false;
  /** a rehearsal is going in another tab: Space and Escape stop it */
  let guard = false;
  let jobs: Skill[] = [];
  let checks: Record<string, JobCheck> = {};
  let settings: Settings = DEFAULT_SETTINGS;

  const setRunning = (r: { name: string } | null) => { const was = running !== null; running = r; if (was !== (r !== null)) env.keepAlive?.(r !== null); };
  const overlay = new Overlay(doc, { speech: env.speech, dwellMs: settings.scanMs, onStop: () => { void env.send({ type: 'stop' }); } });

  let guessTimer: ReturnType<typeof setTimeout> | null = null;
  /** After the last taught step: what new text did the page show? Sent to the panel as a guess for "success". */
  function guessSuccess() {
    // the recorder runs before the page's own handlers, so this snapshot is the page as it was before the click
    const before = snapshot(doc);
    if (guessTimer) clearTimeout(guessTimer);
    guessTimer = setTimeout(() => { guessTimer = null; if (teacher) void env.send({ type: 'success-guess', text: newText(before, doc) }); }, successDelay.ms);
  }
  function startTeach(startAt: number) {
    teacher = new ScreenAdapter(
      doc,
      (t) => { env.speech.speak(t); void env.send({ type: 'note', text: t }); },
      { url: env.url, spot: true, startAt, onStep: (step) => { const traits = traitsForStep(doc, step); if (traits) step.expect = { ...step.expect, ...traits }; guessSuccess(); void env.send({ type: 'step-recorded', step, presses: pressesForStep(doc, step) }); } },
    );
    teacher.startTeaching();
    doc.addEventListener('click', onTeachClick, true);
  }
  async function stopTeach() { if (guessTimer) { clearTimeout(guessTimer); guessTimer = null; } doc.removeEventListener('click', onTeachClick, true); if (teacher) { await teacher.record(); teacher = null; } }
  /** Tells the worker about a click the recorder should turn into a step (a named control, not a field or a secret), so it can notice if none arrives. */
  const onTeachClick = (e: Event) => {
    let el = e.target as Element | null;
    if (!el || !('closest' in el) || isSensitiveField(el) || isTextField(el)) return;
    while (el && !roleOf(el)) el = el.parentElement;
    if (el && nameOf(el)) void env.send({ type: 'teach-click' });
  };

  /** What the last run proved: a card with Close, gone after 15 s. */
  let notice: { title: string; check: string | null; hand: number | null } | null = null;
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;
  const closeNotice = () => { clearNotice(); render(); };
  const clearNotice = () => { notice = null; if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null; } };

  /** the job whose "Delete 'x'?" ask is on the menu */
  let asking: Skill | null = null;
  function askItems(j: Skill) {
    return [
      { label: 'Keep it', onPick: () => { asking = null; render(); } },
      { label: 'Delete', onPick: () => {
        asking = null;
        void env.send({ type: 'delete-job', id: j.id }).then((r: any) => {
          const t = r?.ok ? `Deleted ${j.name}.` : plainReason(r?.reason ?? 'I could not delete it.');
          render(); overlay.announce(t); env.speech.speak(t);
        });
      } },
    ];
  }
  function menuItems() {
    const picks = jobs.map((j) => ({
      label: j.name, spoken: j.spokenLabel, tag: checks[j.id] && !checks[j.id].ok ? 'Needs a fix' : undefined,
      onPick: () => {
        if (checks[j.id] && !checks[j.id].ok) {
          // a broken job is never run: say so, and tell the helper
          const t = 'This one needs a fix. I told your helper.';
          env.speech.speak(t); overlay.announce(t);
          void env.send({ type: 'broken-picked', id: j.id });
          return;
        }
        clearNotice(); setRunning({ name: j.name }); void env.send({ type: 'run-job', id: j.id }); render(); },
    }));
    // after the jobs: one Delete per job. Deleting always asks first.
    return [...picks, ...jobs.map((j) => ({ label: `Delete ${j.name}`, onPick: () => { asking = j; render(); } }))];
  }
  function render() {
    if (choicesOpen) return;
    if (running) {
      overlay.show(`Running ${running.name}`, [], { hint: 'Press Space or Escape to stop.' });
    } else if (notice) {
      overlay.showDone(notice.title, { check: notice.check, hand: notice.hand }, closeNotice);
    } else if (switchOn && asking && jobs.some((j) => j.id === asking!.id)) {
      const q = `Delete '${asking.name}'? This can't be undone.`;
      overlay.show(`Delete ${asking.name}?`, askItems(asking), { reason: q, intro: `${q} Choose: Keep it, Delete.`, hint: 'Press Space to start, and again when the right one lights up. Escape is STOP.' });
    } else if (switchOn) {
      asking = null;
      overlay.show('Choose a job', menuItems(), { hint: jobs.length ? undefined : 'No jobs yet. Ask your helper to teach one.' });
    } else overlay.hide();
  }

  /** The "replay by spot" option: click what sits at the stored point. No checks. Says what it hit. */
  function runSpot(step: Step): { hit: string | null } {
    const x = step.params.x, y = step.params.y;
    if (typeof x !== 'number' || typeof y !== 'number') return { hit: null };
    const at = (doc as any).elementFromPoint?.(x, y) as Element | null;
    if (!at) return { hit: null };
    let el: Element | null = at;
    while (el && !roleOf(el)) el = el.parentElement;
    const hit = el ? nameOf(el) || roleOf(el) : at.tagName.toLowerCase();
    if (step.action === 'type') { if (el && isTextField(el)) setValue(el, String(step.params.text ?? '')); }
    else ((el ?? at) as HTMLElement).click();
    return { hit };
  }

  /** Waits until the page says the text. STOP, or a newer wait, ends it early. */
  let waitCancel: (() => void) | null = null;
  function waitText(text: string, ms: number): Promise<{ found: boolean; stopped?: boolean }> {
    waitCancel?.();
    return new Promise((resolve) => {
      let timer: ReturnType<typeof setInterval>, limit: ReturnType<typeof setTimeout>;
      const end = (r: { found: boolean; stopped?: boolean }) => { clearInterval(timer); clearTimeout(limit); if (waitCancel === cancel) waitCancel = null; resolve(r); };
      const cancel = () => end({ found: false, stopped: true });
      waitCancel = cancel;
      const look = () => { if (pageSays(doc, text)) end({ found: true }); };
      timer = setInterval(look, 150); limit = setTimeout(() => end({ found: false }), ms);
      look();
    });
  }

  function stopNow() {
    waitCancel?.();
    setRunning(null);
    env.speech.cancel();
    void env.send({ type: 'stop' });
    render();
  }

  const onKey = (e: KeyboardEvent) => {
    const space = e.key === ' ' || e.code === 'Space';
    if (!space && e.key !== 'Escape') return;
    if (!ready || guard) {
      // not known yet whether a job runs (a page just loaded), or a rehearsal runs elsewhere: STOP is harmless if nothing runs
      if (!e.repeat) void env.send({ type: 'stop' });
      if (!typing(e.target)) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (running) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) stopNow(); return; }
    if (notice && !choicesOpen && !typing(e.target)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) closeNotice(); return; }
    if (!switchOn && !choicesOpen) return;
    if (typing(e.target) && !choicesOpen) return; // the failure choices need the switch even from a text box
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (space) overlay.switchPress(); else overlay.stopPress();
  };
  // a focused button would also click on Space keyup
  const onKeyUp = (e: KeyboardEvent) => {
    if ((e.key === ' ' || e.code === 'Space') && (!ready || guard || running || switchOn || choicesOpen) && (choicesOpen || !typing(e.target))) { e.preventDefault(); e.stopPropagation(); }
  };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('keyup', onKeyUp, true);
  let storageListener: ((c: any) => void) | null = null;
  /** Stops this copy for good: used when a newer copy takes over the page. */
  function dispose() {
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('keyup', onKeyUp, true);
    if (storageListener) { try { chrome.storage.onChanged?.removeListener?.(storageListener); } catch { /* dead */ } storageListener = null; }
    doc.removeEventListener('click', onTeachClick, true);
    if (teacher) { void teacher.record(); teacher = null; }
    try { env.keepAlive?.(false); } catch { /* dead */ }
    overlay.hide();
    disposed = true;
  }
  let disposed = false;

  async function handle(msg: any): Promise<any> {
    switch (msg?.type) {
      case 'teach-on': try { startTeach(Number(msg.startAt) || 0); } catch { return { ok: false, recording: false }; } return { ok: true, recording: teacher !== null };
      case 'teach-off': await stopTeach(); return { ok: true };
      case 'say': env.speech.speak(String(msg.text)); return { ok: true };
      case 'check': {
        const r = await adapter.check(msg.step as Step);
        if (!r.ok) return /^I can't find /.test(r.reason) ? { ...r, candidates: collectCandidates(doc, msg.step as Step) } : r;
        const presses = pressesForStep(doc, msg.step as Step);
        return presses === null ? r : { ...r, presses };
      }
      case 'run': await adapter.run(msg.step as Step); return { ok: true };
      case 'run-spot': return runSpot(msg.step as Step);
      case 'wait-text': return waitText(String(msg.text ?? ''), Number(msg.ms) || 60000);
      case 'stop': waitCancel?.(); await adapter.stop(); env.speech.cancel(); return { ok: true };
      case 'choices': {
        setRunning(null); choicesOpen = true;
        const labels = (msg.options as Array<{ id: string; label: string }>).map((o) => o.label).join(', ');
        overlay.show(String(msg.title ?? 'That step failed'), (msg.options as Array<{ id: string; label: string }>).map((o) => ({
          label: o.label,
          onPick: () => { choicesOpen = false; overlay.hide(); void env.send({ type: 'choice', id: o.id }); },
        })), { reason: plainReason(msg.reason), intro: `${plainReason(msg.reason)} Choose: ${labels}.`, startAfterMs: 4000, hint: 'Press Space when the right one lights up. Escape is STOP.' });
        return { ok: true };
      }
      case 'choices-off': choicesOpen = false; render(); return { ok: true };
      case 'rehearse-guard': guard = msg.on === true; return { ok: true };
      case 'proof': clearNotice(); notice = { title: String(msg.title ?? ''), check: typeof msg.check === 'string' ? msg.check : null, hand: typeof msg.hand === 'number' ? msg.hand : null }; noticeTimer = setTimeout(() => { notice = null; noticeTimer = null; render(); }, 15000); render(); return { ok: true };
      case 'run-state': if (msg.running) clearNotice(); setRunning(msg.running ? { name: String(msg.name ?? '') } : null); render(); return { ok: true };
      default: return undefined;
    }
  }

  function applySettings(s: Partial<Settings>) {
    settings = { ...DEFAULT_SETTINGS, ...s };
    env.speech.setEnabled(settings.speech);
    overlay.setDwell(settings.scanMs);
  }

  async function init() {
    try { await load(); } finally { ready = true; }
  }
  async function load() {
    const st = await chrome.storage.local.get(['jobs', 'settings', 'switchMode', 'checks']);
    applySettings(st.settings ?? {});
    jobs = parseJobs(st.jobs);
    checks = st.checks ?? {};
    switchOn = st.switchMode === true;
    storageListener = (c: any) => {
      if (disposed) return;
      if (c.settings) applySettings(c.settings.newValue ?? {});
      if (c.jobs) jobs = parseJobs(c.jobs.newValue);
      if (c.checks) checks = c.checks.newValue ?? {};
      if (c.switchMode) switchOn = c.switchMode.newValue === true;
      render();
    };
    chrome.storage.onChanged?.addListener(storageListener);
    const h = await env.send({ type: 'hello' });
    if (h?.teaching) startTeach(Number(h.startAt) || 0);
    if (h?.running) setRunning({ name: String(h.name ?? '') });
    render();
  }
  return { handle, init, dispose, overlay, get state() { return { switchOn, running, choicesOpen }; } };
}

import { plainReason } from './plain-reason.js';
import { loadSkill, saveSkill } from '../../../skeleton/src/skill.js';
function parseJobs(raw: unknown): Skill[] {
  const out: Skill[] = [];
  for (const t of Array.isArray(raw) ? raw : []) { const r = loadSkill(typeof t === 'string' ? t : saveSkill(t)); if (r.ok) out.push(r.skill); }
  return out;
}

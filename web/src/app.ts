import { createMenu, type Menu } from '../../skeleton/src/menu.js';
import { Engine } from '../../skeleton/src/engine.js';
import { Speech } from '../../skeleton/src/speech.js';
import { HONEST_LINE } from '../../skeleton/src/safety.js';
import type { Clock } from '../../skeleton/src/scanner.js';
import type { Adapter } from '../../skeleton/src/adapter.js';
import type { Skill, Step } from '../../skeleton/src/skill.js';
import { ARM_SKILLS, ARM_LOGS, DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';
import { RecordedArmAdapter } from './recorded-arm-adapter.js';
import { ClipPlayer } from './clip-player.js';
import { LogView, lookedFor, plainStep, type Entry } from './log-view.js';
import { DemoFrame } from './demo-frame.js';
import { RoutingAdapter } from '../../skeleton/src/routing-adapter.js';
import { CALL_FOR_HELP, HELP_CHIME, CALL_BUTTON_ARM_ID } from './mixed.js';
import { HelpChimeAdapter, type AudioContextLike } from '../../apps/help-chime/src/adapter.js';
import { SwitchSetup, loadScanTime, saveScanTime, NOT_ENOUGH, secondsText, type SetupClock } from './switch-setup.js';
import { renderStatusBar } from './statusbar.js';
import { mountClipCard } from './clip-card.js';
import { rowInfo, loadRuns, countRun } from './rows.js';
import { markFor } from './marks.js';
import { loadTaught, saveTaught, labelled, plainName } from './store.js';

export interface AppOptions { speech?: Speech; storage?: Storage; clock?: Clock; dwellMs?: number; createAudio?: () => AudioContextLike | null; chimeMs?: number; setupClock?: SetupClock; random?: () => number; beep?: () => void }

const need = (doc: Document, id: string) => {
  const e = doc.getElementById(id);
  if (!e) throw new Error(`Missing #${id} in the page.`);
  return e;
};
const SHORT_SAFETY = 'Arm jobs are recordings. STOP works when this page is focused.';
const IDLE_TITLE = ['Pick a job ', 'with one press'] as const;
const stepLabel = (s?: Step) => (s ? plainStep(s) : '');

export function mountApp(doc: Document, opts: AppOptions = {}) {
  const speech = opts.speech ?? new Speech();
  const storage = opts.storage ?? doc.defaultView!.localStorage;
  const status = need(doc, 'status');
  const video = need(doc, 'clip') as HTMLVideoElement;
  const armNote = need(doc, 'arm-note');
  const clipView = need(doc, 'clip-view');
  const logView = new LogView(need(doc, 'log'), (t) => menu?.announce(t));
  const runLabel = need(doc, 'running-label');
  const jobTitle = need(doc, 'job-title');
  const setTitle = (head: string, tail: string) => {
    jobTitle.replaceChildren(doc.createTextNode(head));
    const em = doc.createElement('em');
    em.textContent = tail;
    jobTitle.append(em);
  };
  /** "Start a video call with Mom" -> head "Start a video call ", tail "with Mom". */
  const splitName = (name: string): [string, string] => {
    const w = plainName(name).split(' ');
    const n = w.length >= 3 ? 2 : 1;
    return [w.slice(0, w.length - n).join(' ') + (w.length > n ? ' ' : ''), w.slice(-n).join(' ')];
  };
  const setIdle = () => { runLabel.textContent = 'Ready · Press Space'; setTitle(IDLE_TITLE[0], IDLE_TITLE[1]); };
  const reduced = !!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const player = new ClipPlayer(video, !reduced);
  let engine: Engine | null = null;
  let running = false;
  const lengthOf = (id: string) => Math.max(0, ...(ARM_LOGS[id]?.steps ?? []).map((s) => s.clipEnd));
  let lastArm = 'demo-arm-press-clock';
  const card = mountClipCard(need(doc, 'clip-card'));
  card.setLength(lengthOf(lastArm));
  let halted = false;
  let menu!: Menu;
  let setup!: SwitchSetup;
  let setupKey: ((e: KeyboardEvent) => void) | undefined;
  let setupKeyUp: ((e: KeyboardEvent) => void) | undefined;

  const say = (t: string) => { status.textContent = t; menu?.announce(t); };
  const io = {
    speak: (t: string) => speech.speak(t),
    show: (t: string) => { status.textContent = t; menu.announce(t); },
    cancelSpeech: () => speech.cancel(),
  };

  // The right column shows the demo page or the arm clip, never both.
  const showClip = () => { clipView.hidden = false; frame.setVisible(false); };
  const showPage = () => { clipView.hidden = true; frame.setVisible(true); };
  const inView = (inner: Adapter): Adapter => ({
    record: () => inner.record(),
    check: (st) => { if (st.action === 'click') showPage(); else showClip(); return inner.check(st); },
    run: (st) => { if (st.action === 'click') showPage(); else showClip(); return inner.run(st); },
    stop: () => inner.stop(),
  });

  const entries = new Map<string, { entry: Entry; t0: number }>();
  /** Keeps "STEP n OF m" and the title in step with the engine. */
  const track = (inner: Adapter, skill: Skill): Adapter => ({
    record: () => inner.record(),
    check: async (st) => {
      const n = skill.steps.indexOf(st) + 1;
      runLabel.textContent = `Running now · Step ${n} of ${skill.steps.length}`;
      const entry = logView.begin(stepLabel(st) || st.id, lookedFor(st));
      entries.set(st.id, { entry, t0: Date.now() });
      const secs = () => (Date.now() - entries.get(st.id)!.t0) / 1000;
      try {
        const res = await inner.check(st);
        if (!res.ok) logView.fail(entry, res.reason, secs());
        return res;
      } catch (e) {
        logView.fail(entry, e instanceof Error && e.message ? e.message : 'I could not check this step.', secs());
        throw e;
      }
    },
    run: async (st) => {
      const rec = entries.get(st.id);
      try {
        await inner.run(st);
        if (rec && !halted) logView.pass(rec.entry, (Date.now() - rec.t0) / 1000);
      } catch (e) {
        if (rec) logView.fail(rec.entry, e instanceof Error && e.message ? e.message : 'This step failed.', (Date.now() - rec.t0) / 1000);
        throw e;
      }
    },
    stop: () => inner.stop(),
  });

  const frame: DemoFrame = new DemoFrame(need(doc, 'demo'), {
    speak: io.speak,
    announce: say,
    beforeTeach: () => (running ? 'Wait for the job to finish.' : null),
    onPage: (d) => { menu?.attachDocument(d); if (setupKey) d.addEventListener('keydown', setupKey); if (setupKeyUp) d.addEventListener('keyup', setupKeyUp); },
    onSaved(skill) {
      saveTaught(storage, skill);
      menu.addSkill(labelled(skill));
      jobsCount();
      say(`Saved ${skill.name}. It is now on the menu.`);
      menu.spotlight(labelled(skill).name);
    },
    onDone: () => (doc.getElementById('sio-list') as HTMLElement | null)?.focus(),
  }, need(doc, 'teach-tools'), need(doc, 'teach-banner'));

  async function run(skill: Skill) {
    if (engine || running) return;
    if (frame.isTeaching) { say('Finish or cancel teaching first.'); return; }
    running = true;
    menu.setBusy(true);
    try {
      let adapter: Adapter;
      let recording = false;
      const chimeOnly = skill.kind === 'other' && skill.steps.every((s) => s.action === 'alert');
      if (chimeOnly) {
        adapter = new HelpChimeAdapter({ createContext: opts.createAudio, durationMs: opts.chimeMs, speak: (t) => { io.speak(t); io.show(t); } });
      } else if (skill.kind === 'mixed') {
        const rec = ARM_LOGS[CALL_BUTTON_ARM_ID];
        lastArm = CALL_BUTTON_ARM_ID; card.setLength(lengthOf(lastArm));
        const page = skill.steps.find((s) => typeof s.params.page === 'string')?.params.page;
        if (typeof page === 'string' && page !== frame.page) await frame.show(page);
        recording = true;
        armNote.textContent = rec.note ?? '';
        adapter = inView(new RoutingAdapter({ arm: new RecordedArmAdapter(rec, player), screen: frame.adapter }));
      } else if (skill.kind === 'arm') {
        const rec = ARM_LOGS[skill.id];
        if (!rec) { say('I have no recording for this arm skill.'); return; }
        lastArm = skill.id; card.setLength(lengthOf(lastArm));
        recording = true;
        armNote.textContent = rec.note ?? '';
        adapter = inView(new RecordedArmAdapter(rec, player));
      } else {
        const page = skill.steps[0]?.params.page;
        if (typeof page === 'string' && page !== frame.page) await frame.show(page);
        adapter = frame.adapter;
      }
      halted = false;
      entries.clear();
      logView.clear(`Checks · ${plainName(skill.name)}`, recording);
      setTitle(...splitName(skill.name));
      runLabel.textContent = `Running now · Step 1 of ${skill.steps.length}`;
      engine = new Engine(track(adapter, skill), io);
      const out = await engine.run(skill);
      logView.settle();
      if (out.status === 'done') {
        countRun(storage, skill.id);
        const r = rowSubs.get(skill.id);
        if (r) r.sub.textContent = rowInfo(r.skill, loadRuns(storage)).line;
      }
      if (out.status === 'stopped') say('Stopped.');
    } finally {
      showPage();
      setIdle();
      engine = null;
      running = false;
      menu.setBusy(false);
    }
  }

  const rowSubs = new Map<string, { sub: HTMLElement; skill: Skill }>();
  card.onPlay(async () => {
    if (engine || running || frame.isTeaching) { say('Wait for the job to finish.'); return; }
    const rec = ARM_LOGS[lastArm];
    if (!rec) return;
    running = true;
    menu.setBusy(true);
    armNote.textContent = rec.note ?? '';
    say('Playing the arm recording. It is a recording, not live.');
    showClip();
    try { await player.play(rec.clip, 0, lengthOf(lastArm)); } finally { showPage(); running = false; menu.setBusy(false); }
  });
  menu = createMenu(need(doc, 'menu'), {
    speech,
    clock: opts.clock,
    dwellMs: opts.dwellMs,
    renderItem: (s, el) => {
      const mark = doc.createElement('span');
      mark.className = 'row-mark';
      mark.innerHTML = markFor(s);
      const body = doc.createElement('span');
      body.className = 'row-body';
      const name = doc.createElement('span');
      name.className = 'row-name';
      name.textContent = plainName(s.name);
      const sub = doc.createElement('span');
      sub.className = 'row-sub';
      const info = rowInfo(s, loadRuns(storage));
      sub.textContent = info.line;
      const tag = doc.createElement('span');
      tag.className = 'row-tag';
      tag.textContent = info.tag;
      const speaking = doc.createElement('span');
      speaking.className = 'row-speaking';
      speaking.setAttribute('aria-hidden', 'true');
      speaking.innerHTML = '<span class="bars"><i></i><i></i><i></i><i></i></span>Speaking';
      const caption = doc.createElement('span');
      caption.className = 'row-caption';
      caption.textContent = `“${s.spokenLabel}”`;
      const next = doc.createElement('span');
      next.className = 'row-next';
      const dwell = doc.createElement('span');
      dwell.className = 'row-dwell';
      body.append(name, sub, speaking, caption, next);
      el.append(mark, body, tag, dwell);
      rowSubs.set(s.id, { sub, skill: s });
    },
    onHighlight: (_i, _s, el) => {
      const n = el?.querySelector('.row-next');
      if (n) n.textContent = `next in ${(menu.scanner.dwellMs / 1000).toFixed(1)} s`;
    },
    onSelect: (s) => void run(s),
    onScan: () => { status.textContent = 'Scanning. Press Space when your job lights up.'; },
    onStop: () => { halted = true; void engine?.stop(); player.cancel(); setup?.cancel(); },
  });
  // STOP lives in the top bar, always visible. The scan and voice controls live in the Scan speed panel.
  need(doc, 'topbar-stop').append(need(doc, 'sio-stop'));
  const controls = doc.querySelector('.sio-controls');
  if (controls) need(doc, 'speed-tools').append(controls);
  const jobsCount = () => { const t = doc.getElementById('sio-title'); if (t) t.textContent = `Jobs · ${doc.querySelectorAll('#sio-list [role="option"]').length} taught`; };
  // One short line in the jobs panel; the full text (also what is spoken) lives in About.
  need(doc, 'sio-honest').textContent = SHORT_SAFETY;
  need(doc, 'about-safety').textContent = HONEST_LINE;
  speech.onSpeaking = (on) => need(doc, 'menu').classList.toggle('is-speaking', on);
  menu.attachDocument(frame.pageDocument);
  const bar = need(doc, 'statusbar');
  const refreshBar = () => renderStatusBar(bar, { voice: speech.enabled, scanMs: menu.scanner.dwellMs, arm: 'recordings' });
  need(doc, 'sio-speed').addEventListener('input', refreshBar);
  need(doc, 'sio-speech').addEventListener('change', refreshBar);
  const saved = loadScanTime(storage);
  if (saved) menu.setScanTime(saved);
  refreshBar();

  // Switch setup: five cues, press delay measured, scan time set from scanTimeFromDelays.
  const setupPanel = need(doc, 'setup');
  const setupOpen = need(doc, 'setup-open') as HTMLButtonElement;
  const cueEl = need(doc, 'setup-cue');
  const resultEl = need(doc, 'setup-result');
  const win = doc.defaultView;
  const setupClock: SetupClock = opts.setupClock ?? {
    setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id as never), now: () => Date.now(),
  };
  const beep = opts.beep ?? (() => {
    try {
      const Ctx = (win as unknown as { AudioContext?: new () => AudioContext }).AudioContext;
      if (!Ctx) return;
      const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
      g.gain.value = 0.3; o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.25); o.onended = () => void ctx.close();
    } catch { /* no audio: the visible cue still shows */ }
  });
  setup = new SwitchSetup({
    clock: setupClock,
    random: opts.random ?? Math.random,
    cue: () => { cueEl.textContent = 'NOW! Press your switch'; say('Press now'); beep(); },
    speak: (t) => io.speak(t),
    announce: say,
    progress: (n, total) => { cueEl.textContent = 'Wait for the beep...'; need(doc, 'setup-progress').textContent = `Cue ${n} of ${total}`; },
  });
  setupKey = (e: KeyboardEvent) => {
    if (!setup.active) return;
    if (e.key === 'Escape') setup.cancel();
    else if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();   // the focused "Press here" button must not also click on keyup
      if (!e.repeat) setup.press();
    }
  };
  setupKeyUp = (e: KeyboardEvent) => { if (setup.active && (e.key === ' ' || e.code === 'Space')) e.preventDefault(); };
  doc.addEventListener('keydown', setupKey);
  doc.addEventListener('keyup', setupKeyUp);
  frame.pageDocument.addEventListener('keydown', setupKey);
  frame.pageDocument.addEventListener('keyup', setupKeyUp);
  async function runSetup() {
    if (engine || setup.active) return;
    menu.scanner.stop();
    menu.setBusy(true);
    setupPanel.hidden = false;
    setupOpen.hidden = true;
    resultEl.textContent = '';
    setupPanel.focus();
    say('Setup started. Press your switch when you hear the beep, or when you read Press now.');
    const out = await setup.run();
    menu.setBusy(false);
    setupPanel.hidden = true;
    setupOpen.hidden = false;
    if (out && out.scanMs === null) {
      resultEl.textContent = NOT_ENOUGH;
      io.speak(NOT_ENOUGH);
      say(NOT_ENOUGH);
    } else if (out) {
      menu.setScanTime(out.scanMs);
      refreshBar();
      saveScanTime(storage, out.scanMs);
      const t = `Your scan time is ${secondsText(out.scanMs)} seconds`;
      resultEl.textContent = `${t}.`;
      io.speak(t);
      say(`${t}.`);
    } else {
      speech.cancel();
      const t = 'Setup cancelled. Your scan time did not change.';
      resultEl.textContent = t;
      say(t);
    }
    (doc.getElementById('sio-list') as HTMLElement | null)?.focus();
  }
  setupOpen.addEventListener('click', () => void runSetup());
  need(doc, 'setup-press').addEventListener('click', () => setup.press());
  need(doc, 'setup-cancel').addEventListener('click', () => setup.cancel());
  for (const s of [...ARM_SKILLS, ...DEMO_SCREEN_SKILLS, CALL_FOR_HELP, HELP_CHIME, ...loadTaught(storage)]) menu.addSkill(labelled(s));
  jobsCount();
  return { menu, frame, speech, run, runSetup, setup, get busy() { return engine !== null; } };
}

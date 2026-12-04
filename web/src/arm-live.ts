import { createMenu } from '../../skeleton/src/menu.js';
import { Engine } from '../../skeleton/src/engine.js';
import { Speech } from '../../skeleton/src/speech.js';
import type { Clock } from '../../skeleton/src/scanner.js';
import type { Adapter } from '../../skeleton/src/adapter.js';
import { isThumb, validateSkill, type Json, type Skill, type Step } from '../../skeleton/src/skill.js';
import { hideCard, showDone, showRefusal, showFailed, type Shots } from './arm-card.js';
import type { Proof } from '../../apps/arm-helper/src/adapter.js';
import { mountCameraSetup } from './arm-camera.js';
import { contextTile } from './arm-crop.js';
import { mountHero, stateChip, type ChipTone, type Shot } from './arm-hero.js';
import { makeThumb } from './arm-thumb.js';
import type { Box, Frame, Picture } from '../../apps/arm-helper/src/protocol.js';
import { CHECK_KEY, MORNING_KEY, describeArm, isTime, loadCheck, loadMorning, nextCheck, nextRunAt, reasonOf } from './arm-morning.js';
import { renderStatusBar } from './statusbar.js';
import { ArmAdapter } from '../../apps/arm-helper/src/adapter.js';

/** The live page needs the arm's teach calls on top of the shared adapter interface. */
export interface ReadyAnswer { ok: boolean; lines: string[]; summary: string; jobs: { id: string; ok: boolean; reason?: string }[] }
export interface LiveArm extends Adapter {
  startTeaching(): Promise<void>;
  /** "Is the arm OK?" Reads only. */
  ready?(jobs: { id: string; mark?: Json }[]): Promise<ReadyAnswer>;
  /** The drop-off spot picture taken when teaching ended (once), or null. */
  takeAfter?(): Frame | null;
  /** A note from the last teaching (for example the after picture failed), once. */
  takeNote?(): string | null;
  /** After a run: does the drop-off spot look like when it was taught? Reads only. */
  proof?(after: Frame): Promise<Proof>;
  /** The service still understands set_slow; the page does not use it. */
  setSlow?(on: boolean): Promise<void>;
  /** The service could not confirm the arm stopped. */
  onStopFailed?(cb: (reason: string) => void): void;
  picture?(): Promise<Picture>;
  marks?(set?: { start?: Box; drop?: Box }): Promise<{ start: Box | null; drop: Box | null }>;
}

export interface ArmLiveOptions {
  adapter?: LiveArm;
  speech?: Speech;
  storage?: Storage;
  clock?: Clock;
  dwellMs?: number;
  now?: () => Date;
  fetch?: typeof fetch;
  /** Makes the job's thumbnail from the start-spot snapshot. Default: a canvas crop. */
  thumb?: (shot: Shot | null) => Promise<string | null>;
}
const TOPIC_KEY = 'sio.arm.helper.v1';
const NTFY_MS = 5000;
const SNAP_MS = 2000;
const QUIET_MS = 2000;
const DONE_CHIP = 'Done · the medicine bottle is on the tray';

const KEY = 'sio.arm.live.v1';
const need = (doc: Document, id: string) => {
  const e = doc.getElementById(id);
  if (!e) throw new Error(`Missing #${id} in the page.`);
  return e;
};

function load(storage: Pick<Storage, 'getItem'>): Skill[] {
  try {
    const data = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data.map(validateSkill).flatMap((r) => (r.ok && r.skill.kind === 'arm' ? [r.skill] : [])) : [];
  } catch { return []; }
}

/** The live arm page: teach on the real arm, put the job on the menu, run it through the Engine. */
export function mountArmLive(doc: Document, opts: ArmLiveOptions = {}) {
  const speech = opts.speech ?? new Speech();
  const storage = opts.storage ?? doc.defaultView!.localStorage;
  const adapter: LiveArm = opts.adapter ?? new ArmAdapter();
  const status = need(doc, 'status');
  const teachBtn = need(doc, 'arm-teach') as HTMLButtonElement;
  const nameInput = need(doc, 'arm-name') as HTMLInputElement;
  const saveBtn = need(doc, 'arm-save') as HTMLButtonElement;
  const logEl = need(doc, 'log');
  let teaching = false;
  let pending: Step[] | null = null;
  let pendingAfter: Frame | null = null;
  let startShot: Shot | null = null;   // the snapshot before teaching: the object is on its start spot
  let pendingThumb: string | null = null;
  let running = false;
  let runName = '';
  let doneHold = false;   // the last run ended Done: the chip says so until a check finds the bottle on its start spot
  let gen = 0;            // bumps when a run or teach starts, so an older quiet check cannot change the chip
  let chipOverride: string | null = null;   // "Checking the arm…"
  const saved = load(storage);
  const nowDate = () => (opts.now ? opts.now() : new Date());
  let refusedId: string | null = null;   // the job whose refusal card is showing
  const broken = new Map<string, string>();   // job id -> why its last check failed ("Needs a fix")
  let armCheck = loadCheck(storage);
  const checkStatus = need(doc, 'arm-check-status');
  const checkLines = need(doc, 'arm-check-lines');
  const checkBtn = need(doc, 'arm-check-btn') as HTMLButtonElement;
  const morningInput = need(doc, 'arm-morning') as HTMLInputElement;
  const topicInput = need(doc, 'arm-topic') as HTMLInputElement;

  const backToMenu = () => (doc.getElementById('sio-list') as HTMLElement | null)?.focus();
  const say = (t: string) => { status.textContent = t; menu.announce(t); };
  const io = {
    speak: (t: string) => speech.speak(t),
    show: say,
    cancelSpeech: () => speech.cancel(),
  };
  adapter.onStopFailed?.((reason) => { say(reason); speech.speak(reason); });
  // One Engine for the page's life, so STOP has something to call even when nothing is running.
  const engine = new Engine(adapter, io);

  const setTeaching = (on: boolean) => {
    teaching = on;
    teachBtn.textContent = on ? 'Stop teaching' : 'Start teaching';
    menu.setBusy(on || running);
  };

  let stopCount = 0;   // counts STOPs, so a run waiting on its first snapshot can see one came in
  const stopAll = () => { stopCount++; void engine.stop().then(() => adapter.stop(), () => adapter.stop()); };
  const menu = createMenu(need(doc, 'menu'), {
    speech,
    clock: opts.clock,
    dwellMs: opts.dwellMs,
    onSelect: (s) => void pick(s),
    renderItem: (s, el) => {
      el.dataset.skillId = s.id;
      const thumb = doc.createElement('span'); thumb.className = 'thumb';
      if (s.thumb && isThumb(s.thumb)) { const im = doc.createElement('img'); im.alt = ''; im.src = s.thumb; thumb.append(im); } else thumb.classList.add('plain');
      const body = doc.createElement('span'); body.className = 'row-body';
      const name = doc.createElement('span'); name.className = 'row-name'; name.textContent = s.name;
      const sub = doc.createElement('span'); sub.className = 'row-sub'; sub.textContent = 'Taught on the real arm';
      body.append(name, sub);
      const tags = doc.createElement('span'); tags.className = 'row-tags';
      const kind = doc.createElement('span'); kind.className = 'row-kind'; kind.textContent = 'ARM';
      const tag = doc.createElement('span'); tag.className = 'row-tag';
      tags.append(kind, tag);
      el.append(thumb, body, tags);
    },
    // STOP works from any state, including idle: the engine halts the adapter, then the adapter is told again directly.
    onStop: () => {
      setTeaching(false);
      pending = null;
      stopAll();
    },
  });
  doc.getElementById('sio-honest')?.remove();   // the footer already carries the full safety line on this page
  for (const s of saved) menu.addSkill(s);
  // Settings live in a collapsed panel: the menu's own controls move there.
  const controlsEl = doc.querySelector('#menu .sio-controls');
  const settingsBody = doc.getElementById('settings-body');
  if (controlsEl && settingsBody) settingsBody.prepend(controlsEl);
  const topStop = doc.getElementById('topbar-stop');
  const stopBtn = doc.getElementById('sio-stop');
  if (topStop && stopBtn) topStop.append(stopBtn);
  const bar = doc.getElementById('statusbar');
  const refreshBar = () => { if (bar) renderStatusBar(bar, { voice: speech.enabled, scanMs: menu.scanner.dwellMs, arm: 'connected' }); };
  doc.getElementById('sio-speed')?.addEventListener('input', refreshBar);
  doc.getElementById('sio-speech')?.addEventListener('change', refreshBar);
  refreshBar();

  // ---- Is the arm OK? -----------------------------------------------------
  const refreshTags = () => {
    for (const row of Array.from(doc.querySelectorAll<HTMLElement>('#sio-list [data-skill-id]'))) {
      const bad = broken.has(row.dataset.skillId!);
      const tag = row.querySelector('.row-tag');
      if (tag) tag.textContent = bad ? 'Needs a fix' : '';
      const sub = row.querySelector('.row-sub');
      if (sub) sub.textContent = bad ? broken.get(row.dataset.skillId!) ?? '' : 'Taught on the real arm';
      const name = saved.find((k) => k.id === row.dataset.skillId)?.name ?? '';
      row.setAttribute('aria-label', bad ? `${name}, needs a fix` : name);
    }
  };
  let chipSaid = '';
  const renderChip = () => {
    if (!hero) return;
    let t: string, tone: ChipTone;
    if (running) { t = `Running: ${runName}`; tone = 'amber'; }
    else if (doneHold) { t = DONE_CHIP; tone = 'green'; }
    else if (chipOverride) { t = chipOverride; tone = 'none'; }
    else { t = stateChip(armCheck); tone = !armCheck ? 'none' : armCheck.ok ? 'green' : 'red'; }
    hero.setState(t, tone);
    const cardUp = doc.getElementById('arm-card')?.hidden === false;   // never talk over a result card's choices
    if (t !== chipSaid && t !== CHECKING && !cardUp) { chipSaid = t; menu.announce(t); }   // the full text, once per change
  };
  const showCheck = () => { checkStatus.textContent = describeArm(armCheck, nowDate()); renderChip(); };
  const jobMarks = () => saved.flatMap((k) => { const m = k.steps.find((x) => x.expect && x.expect.mark)?.expect.mark; return m ? [{ id: k.id, mark: m as Json }] : [{ id: k.id }]; });
  let checking = false;
  const CHECKING = 'Checking the arm…';
  let hero: ReturnType<typeof mountHero> | null = null;
  /** Reads only. Nobody is told by speech unless `spoken` (a person pressed the button). */
  async function checkArm(spoken: boolean) {
    if (!adapter.ready || checking) return;
    checking = true;
    checkStatus.textContent = CHECKING; chipOverride = CHECKING; renderChip();   // the old saved line goes away at once
    let ok = false, summary: string, lines: string[] = [];
    try {
      const r = await adapter.ready(jobMarks());
      ok = r.ok; summary = r.summary; lines = r.lines;
      broken.clear();
      for (const j of r.jobs) if (!j.ok) broken.set(j.id, j.reason ?? 'The check failed.');
      // a job that cannot find its cup also makes the page "not ready"
      if (ok && broken.size) { ok = false; summary = `Not ready: ${[...broken.values()][0]}`; lines = [...lines, summary]; }
    } catch (e) {
      summary = `Not ready: ${e instanceof Error && e.message ? e.message : 'I could not check the arm.'}`; lines = [summary];
    } finally { checking = false; chipOverride = null; }
    if (ok) doneHold = false;
    if (refusedId !== null && !broken.has(refusedId)) closeCard();   // its check passes again
    armCheck = nextCheck(armCheck, ok, reasonOf(summary), nowDate().getTime());
    try { storage.setItem(CHECK_KEY, JSON.stringify(armCheck)); } catch { /* blocked */ }
    checkLines.replaceChildren(...lines.map((t) => { const li = doc.createElement('li'); li.textContent = t; return li; }));
    refreshTags(); showCheck();
    if (spoken) { speech.speak(summary); status.textContent = summary; }
  }
  checkBtn.addEventListener('click', () => void checkArm(true));
  // The quiet check: idle only, one at a time, never spoken. It updates the chip and the Checks panel, and clears a job's "Needs a fix" tag when that job passes (it never adds one).
  let quietBusy = false;
  async function quietCheck() {
    if (!adapter.ready || quietBusy || checking || teaching || running) return;
    const camPanel = doc.getElementById('cam-panel');
    if (camPanel && !camPanel.hidden) return;   // Mark the spots is open
    quietBusy = true;
    const mine = gen;
    let ok = false, summary: string, lines: string[] = [], failing = new Set<string>();
    try {
      const r = await adapter.ready(jobMarks());
      ok = r.ok; summary = r.summary; lines = r.lines;
      failing = new Set(r.jobs.filter((j) => !j.ok).map((j) => j.id));
      const bad = r.jobs.find((j) => !j.ok);
      if (ok && bad) { ok = false; summary = `Not ready: ${bad.reason ?? 'The check failed.'}`; lines = [...lines, summary]; }
    } catch (e) {
      summary = `Not ready: ${e instanceof Error && e.message ? e.message : 'I could not check the arm.'}`; lines = [summary];
    } finally { quietBusy = false; }
    if (mine !== gen || teaching || running) return;   // a run or teach began meanwhile: this answer is old
    for (const id of [...broken.keys()]) if (!failing.has(id)) broken.delete(id);   // clears "Needs a fix", never adds it
    if (ok) doneHold = false;
    if (refusedId !== null && !failing.has(refusedId)) closeCard();   // its check passes again
    armCheck = nextCheck(armCheck, ok, reasonOf(summary), nowDate().getTime());
    try { storage.setItem(CHECK_KEY, JSON.stringify(armCheck)); } catch { /* blocked */ }
    checkLines.replaceChildren(...lines.map((t) => { const li = doc.createElement('li'); li.textContent = t; return li; }));
    refreshTags(); showCheck();
  }
  const quietTimer = doc.defaultView!.setInterval(() => void quietCheck(), QUIET_MS);
  doc.defaultView!.addEventListener('pagehide', () => doc.defaultView!.clearInterval(quietTimer));
  // the morning check: only while this page is open
  let morningAt = loadMorning(storage);
  let morningTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleMorning = () => {
    if (morningTimer) clearTimeout(morningTimer);
    morningTimer = setTimeout(() => { void checkArm(false); scheduleMorning(); }, Math.max(1000, nextRunAt(morningAt, nowDate()) - nowDate().getTime()));
  };
  morningInput.value = morningAt;
  morningInput.addEventListener('change', () => {
    const v = morningInput.value.trim();
    if (!isTime(v)) { morningInput.setAttribute('aria-invalid', 'true'); say('Type the time like 07:00.'); return; }
    morningInput.removeAttribute('aria-invalid');
    morningAt = v.padStart(5, '0');
    try { storage.setItem(MORNING_KEY, JSON.stringify(morningAt)); } catch { /* blocked */ }
    scheduleMorning();
  });
  scheduleMorning();
  showCheck();
  void checkArm(false); // when the page connects

  const idleSlot = doc.querySelector('.proof-empty') as HTMLElement | null;
  const idleHtml = idleSlot?.innerHTML ?? '';
  /** The result slot's placeholder shows both spots live from the hero picture; empty dashed tiles without a picture and both spots. */
  function fillSlot(s: Shot | null): void {
    if (!idleSlot) return;
    if (!s || !s.marks.start || !s.marks.drop) {
      if (idleSlot.classList.contains('spots-live')) { idleSlot.classList.remove('spots-live'); idleSlot.innerHTML = idleHtml; }
      return;
    }
    const p = doc.createElement('p'); p.textContent = 'The arm watches both spots. After a run, the before and after pictures show here.';
    idleSlot.classList.add('spots-live');
    idleSlot.replaceChildren(contextTile(doc, s, 'Start spot · now', 'The start spot now', 'start'), contextTile(doc, s, 'Tray · now', 'The tray now', 'drop'), p);
  }

  // ---- Set up the camera ---------------------------------------------------
  if (adapter.picture && adapter.marks) {
    const cam = { picture: () => adapter.picture!(), marks: (set?: { start?: Box; drop?: Box }) => adapter.marks!(set) };
    const camPanel = need(doc, 'cam-panel');
    // the hero keeps refreshing while teaching and running; it pauses only while the Mark the spots dialog is open
    hero = mountHero(doc, { picture: cam.picture, marks: () => cam.marks() }, { busy: () => !camPanel.hidden, onShot: fillSlot });
    if (checking) chipOverride = CHECKING;
    renderChip();
    mountCameraSetup(doc, cam, () => { void hero?.reloadMarks(); void checkArm(false); });
  } else { need(doc, 'arm-camera').hidden = true; need(doc, 'cam-open').hidden = true; }

  // ---- Tell my helper (ntfy, only if a topic is set) ----------------------------
  topicInput.value = storage.getItem(TOPIC_KEY) ?? '';
  topicInput.addEventListener('change', () => {
    const v = topicInput.value.trim();
    if (v !== '' && !/^[A-Za-z0-9_-]{1,64}$/.test(v)) { topicInput.setAttribute('aria-invalid', 'true'); say("That topic has characters I can't use. Letters, numbers, - and _ only."); return; }
    topicInput.removeAttribute('aria-invalid');
    try { storage.setItem(TOPIC_KEY, v); } catch { /* blocked */ }
  });
  async function tellHelper(job: string, reason: string): Promise<boolean> {
    const topic = storage.getItem(TOPIC_KEY) ?? '';
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(topic)) return false;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), NTFY_MS);
    try {
      const res = await (opts.fetch ?? fetch)(`https://ntfy.sh/${topic}`, { method: 'POST', body: `${job}: ${reason}`, signal: ctl.signal });
      return res.ok !== false;
    } catch { return false; } finally { clearTimeout(timer); }
  }

  /** A job whose check failed is never run. */
  async function pick(skill: Skill) {
    const why = broken.get(skill.id);
    if (why === undefined) return run(skill);
    gen++;
    refusedId = skill.id;
    const told = tellHelper(skill.name, why);
    const t = `Can't run ${skill.name}. ${why}`;
    say(t); speech.speak(t);
    const showIt = (sent: boolean) => {
      if (refusedId !== skill.id) return;   // closed or replaced meanwhile
      showRefusal(doc, cardEl, { title: `Can't run ${skill.name}`, reason: why, hint: "Put it back on its start spot, and I'll be ready.", told: sent, shots: { before: hero?.latest() ?? null, after: null } }, closeCard);
    };
    showIt(false);
    if (await told) { showIt(true); const m = 'I told your helper.'; say(`${t} ${m}`); speech.speak(m); }
  }

  const cardEl = need(doc, 'arm-card');
  const closeCard = () => { refusedId = null; hideCard(cardEl); menu.endChoices(); };

  /** The same job, but first slowly back to its start pose. Its own checks still run before the job's first step. */
  function withBackToStart(skill: Skill): Skill {
    const first = skill.steps.map((st) => st.params.path).find((p) => Array.isArray(p) && Array.isArray(p[0]));
    if (!first) return skill;
    const back: Step = { id: 'back-to-start', action: 'move', params: { path: [(first as Json[])[0]], speed: 1 / 6 }, expect: {} };
    return { ...skill, steps: [back, ...skill.steps] };
  }

  /** After a finished run: look at the drop-off spot if this job has an after picture. Silent about proof otherwise. */
  async function showResult(skill: Skill, shots: Shots): Promise<boolean> {
    let check: string | null = null, note: string | null = null;
    if (skill.after && adapter.proof) {
      let r: Proof | null = null;
      try { r = await adapter.proof(skill.after); } catch { note = "I couldn't check the tray."; }
      if (r && !r.skipped) {
        if (r.ok) check = 'I checked: the tray looks like when you taught it.';
        else if (r.unseen) note = `I couldn't check the tray. ${r.reason ?? "I can't see the camera."}`;
        else {
          const reason = r.reason ?? "The tray doesn't look right.";
          const t = `${skill.name} didn't finish. ${reason}`;
          say(t); speech.speak(t);
          const btns = showFailed(doc, cardEl, { title: `${skill.name} didn't finish.`, reason, shots }, {
            onTry: () => {
              closeCard();
              const m = 'Moving back to the start, slowly.';  // the old failure text is replaced, not left on screen
              say(m); speech.speak(m);
              void run(skill, true);
            },
            onTell: async () => {
              const sent = await tellHelper(skill.name, reason);
              const m = sent ? 'I told your helper.' : "I couldn't tell your helper. Please tell them.";
              say(m); speech.speak(m);
            },
            onStop: () => { closeCard(); stopAll(); },
          });
          // one switch: the choices are scanned and spoken like the menu, Space picks the lit one
          menu.scanChoices(btns.map((b) => ({ label: b.textContent ?? '', el: b, pick: () => b.click() })));
          return false;
        }
      }
    }
    const line = `Done: ${skill.name}.${check ? ` ${check}` : note ? ` ${note}` : ''}`;
    say(line);
    if (check) speech.speak(check); else if (note) speech.speak(note);
    speech.speak('1 press instead of asking someone.');
    showDone(doc, cardEl, { title: `Done: ${skill.name}`, check, note, press: true, shots }, closeCard);
    return true;
  }

  async function run(skill: Skill, retry = false) {
    if (running) return;
    running = true; runName = skill.name; doneHold = false; gen++;
    renderChip();
    menu.setBusy(true);
    logEl.replaceChildren();
    closeCard();
    try {
      // a snapshot just before the run; STOP during the wait means the run never starts
      const seq = stopCount;
      const before = hero ? await hero.snap(SNAP_MS) : null;
      if (stopCount !== seq) { say('Stopped.'); return; }
      const go = retry ? withBackToStart(skill) : skill;
      const out = await engine.run(go);
      const words = (id: string) => {
        const st = go.steps.find((x) => x.id === id);
        if (id === 'back-to-start') return 'the way back to the start';
        return st?.action === 'grip' ? 'the grip' : st?.action === 'move' ? 'the move' : 'the step';
      };
      const ol = doc.createElement('ol');
      for (const e of out.log) {
        const li = doc.createElement('li');
        li.textContent = e.check === 'ok' ? `Checked: ${words(e.stepId)}` : `Stopped before ${words(e.stepId)}. ${e.check}`;
        ol.append(li);
      }
      logEl.append(ol);
      if (out.status === 'stopped') say('Stopped.');
      if (out.status === 'done') {
        const after = hero ? await hero.snap(SNAP_MS) : null;
        const fin = await showResult(skill, { before, after });
        if (fin) doneHold = true;
      }
    } finally {
      running = false;
      menu.setBusy(teaching);
      renderChip();
    }
  }

  teachBtn.addEventListener('click', async () => {
    if (running) { say('Wait for the job to finish, or press STOP.'); return backToMenu(); }
    if (!teaching) {
      try {
        startShot = hero?.latest() ?? null;
        doneHold = false; gen++; renderChip();
        await adapter.startTeaching();
        pending = null; pendingAfter = null; pendingThumb = null;
        setTeaching(true);
        say('Teaching. Move the leader arm through the job, then press Stop teaching.');
      } catch (e) {
        const msg = e instanceof Error && e.message ? e.message : 'I could not start teaching.';
        io.speak(msg); say(msg);
      }
    } else {
      setTeaching(false);
      try {
        pending = await adapter.record();
        pendingAfter = adapter.takeAfter?.() ?? null;
        const shot = startShot;
        void (opts.thumb ? opts.thumb(shot) : makeThumb(doc, shot)).then((t) => { if (pending && isThumb(t)) pendingThumb = t; }, () => { /* no thumbnail */ });
        const note = adapter.takeNote?.() ?? null;
        const done = `${note ? `${note} ` : ''}Got it. Type a name and press Save job.`;
        say(done);
        io.speak(done);
      } catch (e) {
        pending = null;
        const msg = e instanceof Error && e.message ? e.message : 'I could not record that.';
        io.speak(msg); say(msg);
      }
    }
    backToMenu();
  });

  saveBtn.addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!pending) { say('Teach a job first.'); return backToMenu(); }
    if (!name) { say('Give the job a name first.'); return; }
    const skill: Skill = { version: 1, id: `arm-live-${Date.now()}`, name, spokenLabel: name, kind: 'arm', steps: pending, ...(pendingAfter ? { after: pendingAfter } : {}), ...(pendingThumb ? { thumb: pendingThumb } : {}) };
    saved.push(skill);
    try { storage.setItem(KEY, JSON.stringify(saved)); } catch { /* storage may be blocked */ }
    menu.addSkill(skill);
    pending = null; pendingAfter = null; pendingThumb = null;
    nameInput.value = '';
    say(`Saved ${name}. It is now on the menu.`);
    backToMenu();
  });

  return { menu, engine, adapter, speech, run, get teaching() { return teaching; } };
}

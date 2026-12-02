import { createMenu } from '../../skeleton/src/menu.js';
import { Engine } from '../../skeleton/src/engine.js';
import { Speech } from '../../skeleton/src/speech.js';
import type { Clock } from '../../skeleton/src/scanner.js';
import type { Adapter } from '../../skeleton/src/adapter.js';
import { validateSkill, type Skill, type Step } from '../../skeleton/src/skill.js';
import { renderStatusBar } from './statusbar.js';
import { ArmAdapter } from '../../apps/arm-helper/src/adapter.js';

/** The live page needs the arm's teach calls on top of the shared adapter interface. */
export interface LiveArm extends Adapter { startTeaching(): Promise<void> }

export interface ArmLiveOptions {
  adapter?: LiveArm;
  speech?: Speech;
  storage?: Storage;
  clock?: Clock;
  dwellMs?: number;
}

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
  let running = false;
  const saved = load(storage);

  const backToMenu = () => (doc.getElementById('sio-list') as HTMLElement | null)?.focus();
  const say = (t: string) => { status.textContent = t; menu.announce(t); };
  const io = {
    speak: (t: string) => speech.speak(t),
    show: say,
    cancelSpeech: () => speech.cancel(),
  };
  // One Engine for the page's life, so STOP has something to call even when nothing is running.
  const engine = new Engine(adapter, io);

  const setTeaching = (on: boolean) => {
    teaching = on;
    teachBtn.textContent = on ? 'Stop teaching' : 'Start teaching';
    menu.setBusy(on || running);
  };

  const menu = createMenu(need(doc, 'menu'), {
    speech,
    clock: opts.clock,
    dwellMs: opts.dwellMs,
    onSelect: (s) => void run(s),
    // STOP works from any state, including idle: the engine halts the adapter, then the adapter is told again directly.
    onStop: () => {
      setTeaching(false);
      pending = null;
      void engine.stop().then(() => adapter.stop(), () => adapter.stop());
    },
  });
  for (const s of saved) menu.addSkill(s);
  const topStop = doc.getElementById('topbar-stop');
  const stopBtn = doc.getElementById('sio-stop');
  if (topStop && stopBtn) topStop.append(stopBtn);
  const bar = doc.getElementById('statusbar');
  const refreshBar = () => { if (bar) renderStatusBar(bar, { voice: speech.enabled, scanMs: menu.scanner.dwellMs, arm: 'connected' }); };
  doc.getElementById('sio-speed')?.addEventListener('input', refreshBar);
  doc.getElementById('sio-speech')?.addEventListener('change', refreshBar);
  refreshBar();

  async function run(skill: Skill) {
    if (running) return;
    running = true;
    menu.setBusy(true);
    logEl.replaceChildren();
    try {
      const out = await engine.run(skill);
      const ol = doc.createElement('ol');
      for (const e of out.log) {
        const li = doc.createElement('li');
        li.textContent = e.check === 'ok' ? `Check passed (OK)` : `Check failed, STOPPED. ${e.check}`;
        ol.append(li);
      }
      logEl.append(ol);
      if (out.status === 'stopped') say('Stopped.');
    } finally {
      running = false;
      menu.setBusy(teaching);
    }
  }

  teachBtn.addEventListener('click', async () => {
    if (running) { say('Wait for the job to finish, or press STOP.'); return backToMenu(); }
    if (!teaching) {
      try {
        await adapter.startTeaching();
        pending = null;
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
        say('Got it. Type a name and press Save job.');
        io.speak('Got it. Type a name and press Save job.');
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
    const skill: Skill = { version: 1, id: `arm-live-${Date.now()}`, name, spokenLabel: name, kind: 'arm', steps: pending };
    saved.push(skill);
    try { storage.setItem(KEY, JSON.stringify(saved)); } catch { /* storage may be blocked */ }
    menu.addSkill(skill);
    pending = null;
    nameInput.value = '';
    say(`Saved ${name}. It is now on the menu.`);
    backToMenu();
  });

  return { menu, engine, adapter, speech, run, get teaching() { return teaching; } };
}

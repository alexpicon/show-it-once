import { createMenu, type Menu } from '../../skeleton/src/menu.js';
import { Engine } from '../../skeleton/src/engine.js';
import { Speech } from '../../skeleton/src/speech.js';
import type { Clock } from '../../skeleton/src/scanner.js';
import type { Adapter } from '../../skeleton/src/adapter.js';
import type { Skill, Step } from '../../skeleton/src/skill.js';
import { ARM_SKILLS, ARM_LOGS, DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';
import { RecordedArmAdapter } from './recorded-arm-adapter.js';
import { ClipPlayer } from './clip-player.js';
import { LogView } from './log-view.js';
import { DemoFrame } from './demo-frame.js';
import { RoutingAdapter } from '../../skeleton/src/routing-adapter.js';
import { CALL_FOR_HELP, HELP_CHIME, CALL_BUTTON_ARM_ID } from './mixed.js';
import { HelpChimeAdapter, type AudioContextLike } from '../../apps/help-chime/src/adapter.js';
import { loadTaught, saveTaught, labelled } from './store.js';

export interface AppOptions { speech?: Speech; storage?: Storage; clock?: Clock; dwellMs?: number; createAudio?: () => AudioContextLike | null; chimeMs?: number }

const need = (doc: Document, id: string) => {
  const e = doc.getElementById(id);
  if (!e) throw new Error(`Missing #${id} in the page.`);
  return e;
};
const stepLabel = (s?: Step) => (s ? String(s.params.label ?? `${s.action} ${s.params.name ?? ''}`.trim()) : '');

export function mountApp(doc: Document, opts: AppOptions = {}) {
  const speech = opts.speech ?? new Speech();
  const storage = opts.storage ?? doc.defaultView!.localStorage;
  const status = need(doc, 'status');
  const video = need(doc, 'clip') as HTMLVideoElement;
  const armNote = need(doc, 'arm-note');
  const clipView = need(doc, 'clip-view');
  const logView = new LogView(need(doc, 'log'));
  const reduced = !!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const player = new ClipPlayer(video, !reduced);
  let engine: Engine | null = null;
  let menu!: Menu;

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

  const frame = new DemoFrame(need(doc, 'demo'), {
    speak: io.speak,
    announce: say,
    onPage: (d) => menu?.attachDocument(d),
    onSaved(skill) {
      saveTaught(storage, skill);
      menu.addSkill(labelled(skill));
      say(`Saved ${skill.name}. It is now on the menu.`);
      menu.spotlight(labelled(skill).name);
    },
    onDone: () => (doc.getElementById('sio-list') as HTMLElement | null)?.focus(),
  }, need(doc, 'teach-tools'), need(doc, 'teach-banner'));

  async function run(skill: Skill) {
    if (engine) return;
    menu.setBusy(true);
    try {
      let adapter: Adapter;
      let recording = false;
      const chimeOnly = skill.kind === 'other' && skill.steps.every((s) => s.action === 'alert');
      if (chimeOnly) {
        adapter = new HelpChimeAdapter({ createContext: opts.createAudio, durationMs: opts.chimeMs, speak: (t) => { io.speak(t); io.show(t); } });
      } else if (skill.kind === 'mixed') {
        const rec = ARM_LOGS[CALL_BUTTON_ARM_ID];
        const page = skill.steps.find((s) => typeof s.params.page === 'string')?.params.page;
        if (typeof page === 'string' && page !== frame.page) await frame.show(page);
        recording = true;
        armNote.textContent = rec.note ?? '';
        adapter = inView(new RoutingAdapter({ arm: new RecordedArmAdapter(rec, player), screen: frame.adapter }));
      } else if (skill.kind === 'arm') {
        const rec = ARM_LOGS[skill.id];
        if (!rec) { say('I have no recording for this arm skill.'); return; }
        recording = true;
        armNote.textContent = rec.note ?? '';
        adapter = inView(new RecordedArmAdapter(rec, player));
      } else {
        const page = skill.steps[0]?.params.page;
        if (typeof page === 'string' && page !== frame.page) await frame.show(page);
        adapter = frame.adapter;
      }
      logView.clear(`Step and check log: ${skill.name}`, recording);
      engine = new Engine(adapter, io);
      const out = await engine.run(skill);
      for (const e of out.log) logView.add(stepLabel(skill.steps.find((s) => s.id === e.stepId)) || e.stepId, e.check);
      if (out.status === 'stopped') say('Stopped.');
    } finally {
      showPage();
      engine = null;
      menu.setBusy(false);
    }
  }

  menu = createMenu(need(doc, 'menu'), {
    speech,
    clock: opts.clock,
    dwellMs: opts.dwellMs,
    onSelect: (s) => void run(s),
    onStop: () => { void engine?.stop(); player.cancel(); },
  });
  menu.attachDocument(frame.pageDocument);
  for (const s of [...ARM_SKILLS, ...DEMO_SCREEN_SKILLS, CALL_FOR_HELP, HELP_CHIME, ...loadTaught(storage)]) menu.addSkill(labelled(s));
  return { menu, frame, speech, run, get busy() { return engine !== null; } };
}

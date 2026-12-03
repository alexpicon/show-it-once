import { Scanner, MIN_DWELL_MS, MAX_DWELL_MS, type Clock } from './scanner.js';
import { Speech } from './speech.js';
import { HONEST_LINE } from './safety.js';
import { validateSkill, type Skill } from './skill.js';

export interface MenuOptions {
  speech?: Speech;
  clock?: Clock;
  dwellMs?: number;
  onSelect(skill: Skill): void;
  onStop?(): void;
  /** Called when scanning starts. */
  onScan?(): void;
  /** Optional: fills a menu row (the row keeps its aria-label, the skill name). */
  renderItem?(skill: Skill, el: HTMLElement): void;
  /** Optional: runs on each scan step, with the lit row. */
  onHighlight?(index: number, skill: Skill, el: HTMLElement): void;
}


/** One thing a card offers. While a card is open the scanner lights these in turn, like the menu rows. */
export interface Choice { label: string; el: HTMLElement; pick(): void }

export interface Menu {
  /** Hands the switch to a card's choices: they are lit, spoken and announced in turn, Space picks. The menu scanner waits. */
  scanChoices(choices: Choice[]): void;
  /** The card is closed: the switch goes back to the menu. */
  endChoices(): void;
  addSkill(skill: unknown): { ok: true } | { ok: false; reason: string };
  start(): void;
  /** Call while a skill runs so the switch is ignored. */
  setBusy(busy: boolean): void;
  announce(text: string): void;
  /** Also listen for Space and Escape in another document (an iframe), so the pedals work while focus is inside it. */
  attachDocument(d: Document): void;
  /** Sets the scan time per item (ms), moves the slider, and announces it. */
  setScanTime(ms: number): void;
  /** Lights one menu item and speaks it once, outside the scan (used after a job is saved). Clears on the next scan step or STOP. */
  spotlight(name: string): void;
  destroy(): void;
  readonly scanner: Scanner<Skill>;
}

/** True where Space must keep typing or moving a slider: text-like inputs, textareas, range inputs, editable text. */
function typesSpace(target: EventTarget | null): boolean {
  const t = target as HTMLElement | null;
  if (!t || !t.tagName) return false;
  if (t.tagName === 'TEXTAREA' || t.isContentEditable) return true;
  if (t.tagName !== 'INPUT') return false;
  const type = ((t as HTMLInputElement).type || 'text').toLowerCase();
  return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'image', 'color'].includes(type);
}

export function createMenu(root: HTMLElement, opts: MenuOptions): Menu {
  const doc = root.ownerDocument;
  const speech = opts.speech ?? new Speech();
  const skills: Skill[] = [];
  let busy = false;
  let spokeHonest = false;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text = '') => {
    const e = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    e.textContent = text;
    return e;
  };

  root.classList.add('sio-menu');
  root.replaceChildren();
  const title = el('h2', { id: 'sio-title' }, 'Choose a job');
  const list = el('div', { role: 'listbox', 'aria-labelledby': 'sio-title', tabindex: '0', id: 'sio-list' });
  const live = el('div', { 'aria-live': 'polite', role: 'status', class: 'sio-live' });
  const honest = el('p', { class: 'sio-honest', id: 'sio-honest' }, HONEST_LINE);
  const controls = el('div', { class: 'sio-controls' });

  const speedLabel = el('label', { for: 'sio-speed' }, 'Scan time per item (milliseconds)');
  const speed = el('input', { id: 'sio-speed', type: 'range', min: String(MIN_DWELL_MS), max: String(MAX_DWELL_MS), step: '250' });
  speed.value = String(opts.dwellMs ?? 2000);
  const speechLabel = el('label', { for: 'sio-speech' }, 'Speak aloud');
  const speechBox = el('input', { id: 'sio-speech', type: 'checkbox' });
  speechBox.checked = speech.enabled;
  const rateLabel = el('label', { for: 'sio-rate' }, 'Speech speed');
  const rate = el('input', { id: 'sio-rate', type: 'range', min: '0.5', max: '2', step: '0.25' });
  rate.value = String(speech.rate);
  const stopBtn = el('button', { type: 'button', id: 'sio-stop', class: 'sio-stop' }, 'STOP');
  const readBtn = el('button', { type: 'button', id: 'sio-read' }, 'Read safety note');
  controls.append(speedLabel, speed, speechLabel, speechBox, rateLabel, rate, readBtn, stopBtn);
  root.append(title, list, live, honest, controls);

  const announce = (t: string) => { live.textContent = ''; live.textContent = t; };

  const scanner = new Scanner<Skill>(skills, Number(speed.value), {
    highlight(i, s) {
      Array.from(list.children).forEach((c, n) => {
        const on = n === i;
        c.setAttribute('aria-selected', String(on));
        c.classList.toggle('sio-highlight', on);
        if (on) list.setAttribute('aria-activedescendant', c.id);
      });
      list.style.setProperty('--sio-dwell', `${scanner.dwellMs}ms`);
      opts.onHighlight?.(i, s, list.children[i] as HTMLElement);
      const msg = `${s.spokenLabel}, item ${i + 1} of ${skills.length}`;
      announce(msg);
      speech.speak(s.spokenLabel);
    },
    select(s) {
      announce(`Selected ${s.name}`);
      speech.speak(`Selected ${s.spokenLabel}`);
      opts.onSelect(s);
    },
    stop() {
      Array.from(list.children).forEach((c) => { c.setAttribute('aria-selected', 'false'); c.classList.remove('sio-highlight'); });
    },
  }, opts.clock);

  // ---- a card's choices (Try again / Tell my helper / Stop) take the switch while the card is open ----
  let choiceScan: Scanner<Choice> | null = null;
  let choiceItems: Choice[] = [];
  const unlight = () => choiceItems.forEach((c) => { c.el.classList.remove('sio-highlight'); c.el.removeAttribute('aria-current'); });
  const endChoices = () => {
    if (choiceScan) { choiceScan.stop(); choiceScan = null; }
    unlight();
    choiceItems = [];
  };
  const scanChoices = (choices: Choice[]) => {
    endChoices();
    if (choices.length === 0) return;
    scanner.stop();  // the menu waits; its own highlight is cleared
    choiceItems = choices;
    const cs: Scanner<Choice> = new Scanner<Choice>(choices, scanner.dwellMs, {
      highlight(i, c) {
        choices.forEach((x, n) => {
          x.el.classList.toggle('sio-highlight', n === i);
          if (n === i) x.el.setAttribute('aria-current', 'true'); else x.el.removeAttribute('aria-current');
        });
        c.el.style.setProperty('--sio-dwell', `${cs.dwellMs}ms`);
        announce(`${c.label}, choice ${i + 1} of ${choices.length}`);
        speech.speak(c.label);
      },
      select(c) {
        announce(`Selected ${c.label}`);
        speech.speak(`Selected ${c.label}`);
        c.pick();
        if (choiceScan === cs) cs.start();  // the card is still open (Tell my helper): keep scanning
      },
    }, opts.clock);
    choiceScan = cs;
    cs.start();
  };

  const toList = () => list.focus();
  const doStop = () => {
    endChoices();
    scanner.stop();
    speech.cancel();
    announce('Stopped.');
    opts.onStop?.();
    toList();
  };
  const doSwitch = () => {
    if (busy) return;
    if (choiceScan) { if (choiceScan.state === 'scanning') choiceScan.press(); else choiceScan.start(); return; }
    if (scanner.state === 'scanning') scanner.press();
    else start();
  };
  function start() {
    if (busy) return;
    if (!spokeHonest) { spokeHonest = true; speech.speak(HONEST_LINE); }
    scanner.start();
    opts.onScan?.();
    if (skills.length === 0) announce('No jobs yet. Teach one first.');
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); doStop(); return; }
    if (e.key === ' ' || e.code === 'Space') {
      // Space is the switch everywhere except where it types or moves a slider
      if (typesSpace(e.target)) return;
      e.preventDefault();
      if (e.repeat) return;
      doSwitch();
    }
  };
  // a focused button would also click on Space keyup: swallow that too
  const onKeyUp = (e: KeyboardEvent) => {
    if ((e.key === ' ' || e.code === 'Space') && !typesSpace(e.target)) e.preventDefault();
  };
  const docs = new Set<Document>();
  const attach = (d: Document) => {
    // adding the same function again is a no-op, so this is safe to call after a page reload
    d.addEventListener('keydown', onKey);
    d.addEventListener('keyup', onKeyUp);
    docs.add(d);
  };
  attach(doc);
  // after any control click, focus goes back to the list so Space keeps working (not for the slider: it needs focus)
  controls.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.id !== 'sio-stop' && !(t instanceof HTMLInputElement && t.type === 'range')) toList();
  });
  stopBtn.addEventListener('click', doStop);
  readBtn.addEventListener('click', () => { announce(HONEST_LINE); speech.speak(HONEST_LINE); });
  speed.addEventListener('input', () => { scanner.setDwell(Number(speed.value)); choiceScan?.setDwell(Number(speed.value)); announce(`Scan time ${speed.value} milliseconds`); });
  speechBox.addEventListener('change', () => { speech.setEnabled(speechBox.checked); announce(speechBox.checked ? 'Speech on' : 'Speech off'); });
  rate.addEventListener('input', () => speech.setRate(Number(rate.value)));

  return {
    scanner,
    scanChoices,
    endChoices,
    addSkill(input) {
      const r = validateSkill(input);
      if (!r.ok) { announce(r.reason); return r; }
      skills.push(r.skill);
      const o = el('div', { role: 'option', id: `sio-opt-${skills.length}`, 'aria-selected': 'false', class: 'sio-item' }, opts.renderItem ? '' : r.skill.name);
      if (opts.renderItem) { o.setAttribute('aria-label', r.skill.name); opts.renderItem(r.skill, o); }
      list.append(o);
      scanner.setItems(skills);
      announce(`Added ${r.skill.name}`);
      return { ok: true };
    },
    start,
    setBusy(b) { busy = b; },
    announce,
    setScanTime(ms) {
      const v = Math.min(MAX_DWELL_MS, Math.max(MIN_DWELL_MS, Math.round(ms)));
      speed.value = String(v);
      scanner.setDwell(v);
      choiceScan?.setDwell(v);
      announce(`Scan time ${v} milliseconds`);
    },
    spotlight(name) {
      const i = skills.findIndex((k) => k.name === name);
      if (i < 0) return;
      Array.from(list.children).forEach((c, n) => c.classList.toggle('sio-highlight', n === i));
      speech.speak(skills[i].spokenLabel);
      const clock = opts.clock ?? { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: unknown) => clearTimeout(id as never) };
      clock.setTimeout(() => { if (scanner.state !== 'scanning') list.children[i]?.classList.remove('sio-highlight'); }, 4000);
    },
    attachDocument: attach,
    destroy() { endChoices(); for (const d of docs) { d.removeEventListener('keydown', onKey); d.removeEventListener('keyup', onKeyUp); } scanner.stop(); },
  };
}

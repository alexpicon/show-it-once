import { ScreenAdapter, mountDemoPage, nameOf, roleOf } from '../../apps/screen-helper/src/index.js';
import type { Skill } from '../../skeleton/src/skill.js';
import videoCall from '../../apps/screen-helper/src/pages/video-call.html?raw';
import music from '../../apps/screen-helper/src/pages/music.html?raw';
import messages from '../../apps/screen-helper/src/pages/messages.html?raw';
import css from '../../apps/screen-helper/src/pages/pages.css?raw';

/** The iframe is its own document, so it gets its own @font-face rules (same local font files, no CDN). */
export const PAGE_FONTS = [
  `@font-face{font-family:'Newsreader';font-weight:300;src:url(${new URL('../../node_modules/@fontsource/newsreader/files/newsreader-latin-300-normal.woff2', import.meta.url).href}) format('woff2')}`,
  `@font-face{font-family:'Newsreader';font-style:italic;font-weight:300;src:url(${new URL('../../node_modules/@fontsource/newsreader/files/newsreader-latin-300-italic.woff2', import.meta.url).href}) format('woff2')}`,
  `@font-face{font-family:'Hanken Grotesk';font-weight:400;src:url(${new URL('../../node_modules/@fontsource/hanken-grotesk/files/hanken-grotesk-latin-400-normal.woff2', import.meta.url).href}) format('woff2')}`,
  `@font-face{font-family:'Hanken Grotesk';font-weight:600;src:url(${new URL('../../node_modules/@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff2', import.meta.url).href}) format('woff2')}`,
].join('');

export const PAGES: Record<string, { title: string; html: string }> = {
  'video-call': { title: 'Video call', html: videoCall },
  music: { title: 'Music', html: music },
  messages: { title: 'Messages', html: messages },
};

/** Inline the page css and drop the page's own link and script (the host mounts the page logic). */
function prepare(raw: string): string {
  return raw
    .replace(/<link[^>]*>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace('</head>', `<style>${PAGE_FONTS}${css}</style></head>`);
}

export interface FrameIO {
  speak(text: string): void;
  announce(text: string): void;
  onSaved(skill: Skill): void;
  /** The page document was (re)written: listeners on it were cleared, so attach again. */
  onPage?(d: Document): void;
  /** Teaching ended (saved or cancelled): give the focus back to the menu. */
  onDone?(): void;
  /** Returns a reason to refuse teaching right now, or null. */
  beforeTeach?(): string | null;
}

export class DemoFrame {
  page = 'video-call';
  adapter!: ScreenAdapter;
  private frame: HTMLIFrameElement;
  private pageSel: HTMLSelectElement;
  private hideSel: HTMLSelectElement;
  private nameInput: HTMLInputElement;
  private byInput: HTMLInputElement;
  private startedAt = 0;
  private teaching = false;
  private count = 0;
  private countEl: HTMLElement;
  private startBtn: HTMLButtonElement;

  constructor(private root: HTMLElement, private io: FrameIO, private tools: HTMLElement = root, private banner: HTMLElement = root) {
    const doc = root.ownerDocument;
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text = '') => {
      const e = doc.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      e.textContent = text;
      return e;
    };
    const label = (forId: string, text: string) => el('label', { for: forId }, text);
    this.pageSel = el('select', { id: 'demo-page' });
    for (const [id, p] of Object.entries(PAGES)) this.pageSel.append(el('option', { value: id }, p.title));
    this.frame = el('iframe', { id: 'demo-iframe', title: 'Demo page: the screen helper works on this page' });
    this.hideSel = el('select', { id: 'hide-target' });
    this.byInput = el('input', { id: 'teach-by', type: 'text', autocomplete: 'off' });
    this.nameInput = el('input', { id: 'teach-name', type: 'text', autocomplete: 'off' });
    const teachBtn = el('button', { type: 'button', id: 'teach-start' }, 'Start teaching') as HTMLButtonElement;
    this.startBtn = teachBtn;
    const saveBtn = el('button', { type: 'button', id: 'teach-save' }, 'Save job');
    const cancelBtn = el('button', { type: 'button', id: 'teach-cancel' }, 'Cancel');
    const hideBtn = el('button', { type: 'button', id: 'hide-btn' }, 'Hide this button');
    const showBtn = el('button', { type: 'button', id: 'show-all' }, 'Show all buttons');
    this.countEl = el('p', { id: 'teach-count', class: 'teach-count' }, 'Steps recorded: 0');
    root.replaceChildren(
      el('h2', { id: 'demo-title' }, 'Screen helper demo'),
      this.frame,
    );
    tools.replaceChildren(
      label('demo-page', 'Demo page'), this.pageSel,
      el('p', {}, 'Press Start teaching, click buttons on the demo page, name the job, then press Save job. It then appears on the menu.'),
      teachBtn,
      (() => {
        const sec = el('section', { 'aria-labelledby': 'fail-title' });
        sec.append(
          el('h3', { id: 'fail-title' }, 'Make a check fail'),
          label('hide-target', 'Button to hide'), this.hideSel, hideBtn, showBtn,
        );
        return sec;
      })(),
    );
    banner.hidden = true;
    banner.tabIndex = -1;
    banner.setAttribute('role', 'group');
    banner.setAttribute('aria-label', 'Teaching');
    banner.replaceChildren(
      el('p', { class: 'teach-title' }, 'Recording... click buttons on the page'),
      this.countEl,
      label('teach-name', 'Job name'), this.nameInput, label('teach-by', 'Your name (optional)'), this.byInput, saveBtn, cancelBtn,
    );
    this.pageSel.addEventListener('change', () => this.show(this.pageSel.value));
    teachBtn.addEventListener('click', () => this.startTeaching());
    saveBtn.addEventListener('click', () => void this.save());
    cancelBtn.addEventListener('click', () => this.cancel());
    hideBtn.addEventListener('click', () => this.hide(this.hideSel.value));
    showBtn.addEventListener('click', () => this.showAll());
    this.show('video-call');
  }

  private get doc(): Document { return this.frame.contentDocument!; }
  get pageDocument(): Document { return this.doc; }
  /** Show or hide the demo page (the arm clip takes its place while an arm step runs). */
  setVisible(on: boolean) { this.root.hidden = !on; }

  /** Loads a demo page into the frame (same origin, so the adapter can reach it). */
  async show(page: string): Promise<void> {
    if (!PAGES[page]) return;
    this.page = page;
    this.pageSel.value = page;
    this.endTeaching();
    const d = this.doc;
    d.open();
    d.write(prepare(PAGES[page].html));
    d.close();
    mountDemoPage(d);
    this.io.onPage?.(d);
    this.adapter = new ScreenAdapter(d, this.io.speak);
    // counts the clicks the recorder keeps (same rule: a named control with a role); runs after the recorder
    d.addEventListener('click', (ev) => {
      if (!this.teaching) return;
      let el = ev.target as Element | null;
      while (el && !roleOf(el)) el = el.parentElement;
      if (el && nameOf(el)) { this.count += 1; this.countEl.textContent = `Steps recorded: ${this.count}`; }
    }, true);
    this.hideSel.replaceChildren();
    for (const b of Array.from(d.querySelectorAll('button'))) {
      const n = nameOf(b);
      const o = this.root.ownerDocument.createElement('option');
      o.value = n; o.textContent = n;
      this.hideSel.append(o);
    }
  }

  private endTeaching() {
    this.teaching = false;
    this.count = 0;
    this.countEl.textContent = 'Steps recorded: 0';
    this.banner.hidden = true;
    this.startBtn.disabled = false;
  }

  get isTeaching() { return this.teaching; }

  startTeaching() {
    const why = this.io.beforeTeach?.();
    if (why) { this.io.announce(why); return; }
    this.adapter.startTeaching();
    this.teaching = true;
    this.startedAt = Date.now();
    this.count = 0;
    this.countEl.textContent = 'Steps recorded: 0';
    this.banner.hidden = false;
    this.startBtn.disabled = true;
    this.banner.focus();
    this.io.announce('Recording. Click the buttons in the demo page, then name the job and press Save job, or Cancel.');
  }

  /** Throws the recording away. */
  async cancel() {
    if (!this.teaching) return;
    await this.adapter.record();
    this.nameInput.value = '';
    this.endTeaching();
    this.io.announce('Teaching cancelled. Nothing was saved.');
    this.io.onDone?.();
  }

  async save(): Promise<Skill | null> {
    const name = this.nameInput.value.trim();
    if (!this.teaching) { this.io.announce('Press Start teaching first.'); return null; }
    if (!name) { this.io.announce('Give the job a name first.'); return null; }
    const steps = (await this.adapter.record()).map((s) => ({ ...s, params: { ...s.params, page: this.page } }));
    this.endTeaching();
    if (steps.length === 0) { this.io.announce('I saw no clicks. Press Start teaching and click a button.'); this.io.onDone?.(); return null; }
    const skill: Skill = { version: 1, id: `taught-${Date.now()}`, name, spokenLabel: name, kind: 'screen', steps, taught: { by: this.byInput.value.trim() || 'a helper', at: new Date().toISOString(), seconds: Math.max(1, Math.round((Date.now() - this.startedAt) / 1000)) } };
    this.byInput.value = '';
    this.nameInput.value = '';
    this.io.onSaved(skill);
    this.io.onDone?.();
    return skill;
  }

  /** Removes the button from the page, so a job that needs it fails with "I can't find". */
  hide(name: string) {
    for (const b of Array.from(this.doc.querySelectorAll('button'))) if (nameOf(b) === name) b.remove();
    this.io.announce(`${name} is hidden. Run a job that uses it to see the check fail.`);
  }

  showAll() {
    void this.show(this.page);
    this.io.announce('All buttons are showing.');
  }
}

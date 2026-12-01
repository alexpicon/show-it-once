import { ScreenAdapter, mountDemoPage, nameOf } from '../../apps/screen-helper/src/index.js';
import type { Skill } from '../../skeleton/src/skill.js';
import videoCall from '../../apps/screen-helper/src/pages/video-call.html?raw';
import music from '../../apps/screen-helper/src/pages/music.html?raw';
import messages from '../../apps/screen-helper/src/pages/messages.html?raw';
import css from '../../apps/screen-helper/src/pages/pages.css?raw';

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
    .replace('</head>', `<style>${css}</style></head>`);
}

export interface FrameIO {
  speak(text: string): void;
  announce(text: string): void;
  onSaved(skill: Skill): void;
  /** The page document was (re)written: listeners on it were cleared, so attach again. */
  onPage?(d: Document): void;
}

export class DemoFrame {
  page = 'video-call';
  adapter!: ScreenAdapter;
  private frame: HTMLIFrameElement;
  private pageSel: HTMLSelectElement;
  private hideSel: HTMLSelectElement;
  private nameInput: HTMLInputElement;
  private teaching = false;

  constructor(private root: HTMLElement, private io: FrameIO, private tools: HTMLElement = root) {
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
    this.nameInput = el('input', { id: 'teach-name', type: 'text', autocomplete: 'off' });
    const teachBtn = el('button', { type: 'button', id: 'teach-start' }, 'Start teaching');
    const saveBtn = el('button', { type: 'button', id: 'teach-save' }, 'Save job');
    const hideBtn = el('button', { type: 'button', id: 'hide-btn' }, 'Hide this button');
    const showBtn = el('button', { type: 'button', id: 'show-all' }, 'Show all buttons');
    root.replaceChildren(
      el('h2', { id: 'demo-title' }, 'Screen helper demo'),
      label('demo-page', 'Demo page'), this.pageSel, this.frame,
    );
    tools.replaceChildren(
      el('p', {}, 'Teach it once: press Start teaching, click buttons on the demo page, name the job, press Save job. It then appears on the menu.'),
      teachBtn,
      label('teach-name', 'Job name'), this.nameInput, saveBtn,
      el('h3', {}, 'Make a check fail'),
      label('hide-target', 'Button to hide'), this.hideSel, hideBtn, showBtn,
    );
    this.pageSel.addEventListener('change', () => this.show(this.pageSel.value));
    teachBtn.addEventListener('click', () => this.startTeaching());
    saveBtn.addEventListener('click', () => void this.save());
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
    this.teaching = false;
    const d = this.doc;
    d.open();
    d.write(prepare(PAGES[page].html));
    d.close();
    mountDemoPage(d);
    this.io.onPage?.(d);
    this.adapter = new ScreenAdapter(d, this.io.speak);
    this.hideSel.replaceChildren();
    for (const b of Array.from(d.querySelectorAll('button'))) {
      const n = nameOf(b);
      const o = this.root.ownerDocument.createElement('option');
      o.value = n; o.textContent = n;
      this.hideSel.append(o);
    }
  }

  startTeaching() {
    this.adapter.startTeaching();
    this.teaching = true;
    this.io.announce('Teaching. Click the buttons in the demo page, then name the job and save it.');
  }

  async save(): Promise<Skill | null> {
    const name = this.nameInput.value.trim();
    if (!this.teaching) { this.io.announce('Press Start teaching first.'); return null; }
    if (!name) { this.io.announce('Give the job a name first.'); return null; }
    const steps = (await this.adapter.record()).map((s) => ({ ...s, params: { ...s.params, page: this.page } }));
    this.teaching = false;
    if (steps.length === 0) { this.io.announce('I saw no clicks. Press Start teaching and click a button.'); return null; }
    const skill: Skill = { version: 1, id: `taught-${Date.now()}`, name, spokenLabel: name, kind: 'screen', steps };
    this.nameInput.value = '';
    this.io.onSaved(skill);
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

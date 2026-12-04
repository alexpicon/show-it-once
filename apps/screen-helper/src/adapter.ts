import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';
import { findByRoleName, isEnabled, isVisible } from './a11y.js';
import { Recorder, type RecorderOptions } from './recorder.js';

export class ScreenAdapter implements Adapter {
  private recorder: Recorder;
  private cancelled = false;
  private pending: Array<() => void> = [];
  constructor(private root: Document, private speak: (t: string) => void = () => {}, recorderOptions: RecorderOptions = {}) {
    this.recorder = new Recorder(root, speak, recorderOptions);
  }

  /** Teach mode: call startTeaching(), let the helper click, then record() returns the steps. */
  startTeaching() { this.recorder.start(); }
  async record(): Promise<Step[]> { return this.recorder.stop(); }

  private locate(step: Step): { el?: Element; reason?: string } {
    const role = String(step.params.role ?? '');
    const name = String(step.params.name ?? '');
    const all = findByRoleName(this.root, role, name, String(step.params.key ?? ''));
    if (all.length === 0) return { reason: `I can't find ${name}.` };
    if (all.length > 1) return { reason: `I found more than one ${name}, so I won't guess.` };
    const el = all[0];
    if (!isVisible(el) || !isEnabled(el)) return { reason: `${name} is there but I can't use it right now.` };
    return { el };
  }

  async check(step: Step): Promise<CheckResult> {
    const r = this.locate(step);
    return r.el ? { ok: true } : { ok: false, reason: r.reason! };
  }

  async run(step: Step): Promise<void> {
    this.cancelled = false;
    const r = this.locate(step);
    if (!r.el) throw new Error(r.reason);
    if (this.cancelled) return;
    const el = r.el as HTMLElement;
    if (step.action === 'type') { setValue(el, String(step.params.text ?? '')); return; }
    if (step.action === 'submit') { submitField(el); return; }
    // no focus(): it would move focus into the iframe and the pedals (Space, Escape) would stop reaching the menu
    el.click();
  }

  async stop(): Promise<void> {
    this.cancelled = true;
    for (const f of this.pending.splice(0)) f();
  }
}

/** Sets a text box's value the way a person typing would: through the native setter (works for React boxes), then input and change events. */
export function setValue(el: Element, text: string): void {
  const win = el.ownerDocument.defaultView as (Window & typeof globalThis) | null;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') {
    const proto = tag === 'input' ? win?.HTMLInputElement.prototype : win?.HTMLTextAreaElement.prototype;
    const set = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (set) set.call(el, text); else (el as HTMLInputElement).value = text;
  } else {
    el.textContent = text;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Presses Enter in a text box: submits its form, or sends the Enter key if there is none. */
export function submitField(el: Element): void {
  const form = (el as HTMLInputElement).form ?? el.closest('form');
  if (form && typeof form.requestSubmit === 'function') { form.requestSubmit(); return; }
  for (const type of ['keydown', 'keypress', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
}

import type { Step } from '../../../skeleton/src/skill.js';
import { nameOf, roleOf } from './a11y.js';

export const UNNAMED_MESSAGE = "That has no name, I can't teach it.";
export const PASSWORD_MESSAGE = "I don't record passwords.";

export interface RecorderOptions {
  /** If set, each step keeps the page URL it happened on. */
  url?: () => string;
  /** If set, each step keeps where it happened (x, y) so a spot replay can be compared. */
  spot?: boolean;
  /** Called for each new step, right away. */
  onStep?: (step: Step) => void;
  /** Number of steps already taught on earlier pages. */
  startAt?: number;
}

const NON_TEXT = ['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'image', 'color', 'range', 'hidden'];

/** True for text boxes and text areas (the places where a helper types). */
export function isTextField(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return true;
  if (tag !== 'input') return false;
  return !NON_TEXT.includes((el.getAttribute('type') || 'text').toLowerCase());
}

const SENSITIVE_WORDS = /(^|[^a-z])(card|cvc|cvv|otp)|credit.?card|security.?code|one.?time|verification.?code/i;
const CODE_WORDS = /code|pin|digit|token|verif|secur/i;

/** All the words a person or a script gave this field: name, id, label, placeholder. */
function fieldWords(el: Element): string {
  const doc = el.ownerDocument;
  const parts = ['name', 'id', 'aria-label', 'placeholder', 'title'].map((a) => el.getAttribute(a) || '');
  const id = el.getAttribute('id');
  if (id) for (const l of Array.from(doc.querySelectorAll('label'))) if (l.getAttribute('for') === id) parts.push(l.textContent || '');
  const wrap = el.closest('label'); if (wrap) parts.push(wrap.textContent || '');
  for (const ref of (el.getAttribute('aria-labelledby') || '').split(/\s+/)) if (ref) parts.push(doc.getElementById(ref)?.textContent || '');
  return parts.join(' ');
}

/** What kind of secret a field holds, if any. */
export function sensitiveKind(el: Element): 'password' | 'card' | null {
  if (el.tagName.toLowerCase() === 'input' && (el.getAttribute('type') || '').toLowerCase() === 'password') return 'password';
  const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
  if (/(^|\s)(current-password|new-password)(\s|$)/.test(ac)) return 'password';
  if (/(^|\s)(cc-[a-z-]+|one-time-code)(\s|$)/.test(ac)) return 'card';
  const words = fieldWords(el);
  if (SENSITIVE_WORDS.test(words)) return 'card';
  const max = Number(el.getAttribute('maxlength'));
  if ((el.getAttribute('inputmode') || '').toLowerCase() === 'numeric' && ((max >= 3 && max <= 4) || (max >= 6 && max <= 8)) && CODE_WORDS.test(words)) return 'card';
  return null;
}

/** Passwords, card fields and one-time codes are never recorded. */
export function isSensitiveField(el: Element): boolean { return sensitiveKind(el) !== null; }
export const CARD_MESSAGE = "I don't record card numbers or codes.";
const refuse = (el: Element) => (sensitiveKind(el) === 'card' ? CARD_MESSAGE : PASSWORD_MESSAGE);

export class Recorder {
  steps: Step[] = [];
  private on = false;
  private count = 0;
  private push(role: string, name: string, action: string, extra: Record<string, string> , spot?: { x: number; y: number }) {
    const params: Step['params'] = { role, name, ...extra };
    if (this.opts.url) params.url = this.opts.url();
    if (this.opts.spot && spot) { params.x = Math.round(spot.x); params.y = Math.round(spot.y); }
    this.count += 1;
    const step: Step = { id: `s${this.count}`, action, params, expect: { role, name } };
    this.steps.push(step);
    this.opts.onStep?.(step);
  }
  private target(ev: Event): Element | null {
    const t = ev.target as Element | null;
    return t && 'closest' in t ? t : null;
  }
  private handler = (ev: Event) => {
    const target = this.target(ev);
    if (!target) return;
    if (isSensitiveField(target)) { this.speak(refuse(target)); return; }
    if (isTextField(target)) return; // the typing is recorded when the field changes
    let el: Element | null = target;
    while (el && !roleOf(el)) el = el.parentElement;
    if (!el) return;
    const role = roleOf(el)!;
    const name = nameOf(el);
    if (!name) { this.speak(UNNAMED_MESSAGE); return; }
    const m = ev as MouseEvent;
    this.push(role, name, 'click', {}, typeof m.clientX === 'number' ? { x: m.clientX, y: m.clientY } : undefined);
  };
  private changeHandler = (ev: Event) => {
    const el = this.target(ev) as HTMLInputElement | null;
    if (!el || !isTextField(el)) return;
    if (isSensitiveField(el)) { this.speak(refuse(el)); return; }
    const role = roleOf(el) ?? 'textbox';
    const name = nameOf(el);
    if (!name) { this.speak(UNNAMED_MESSAGE); return; }
    if (el.value === '') return;
    const r = el.getBoundingClientRect?.();
    this.push(role, name, 'type', { text: el.value }, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
  };
  constructor(private root: Document, private speak: (t: string) => void = () => {}, private opts: RecorderOptions = {}) {}
  start() {
    if (this.on) return;
    this.on = true; this.steps = []; this.count = this.opts.startAt ?? 0;
    this.root.addEventListener('click', this.handler, true);
    this.root.addEventListener('change', this.changeHandler, true);
  }
  stop(): Step[] {
    if (this.on) {
      this.root.removeEventListener('click', this.handler, true);
      this.root.removeEventListener('change', this.changeHandler, true);
      this.on = false;
    }
    return this.steps;
  }
}

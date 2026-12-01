import type { Step } from '../../../skeleton/src/skill.js';
import { nameOf, roleOf } from './a11y.js';

export const UNNAMED_MESSAGE = "That has no name, I can't teach it.";

export class Recorder {
  steps: Step[] = [];
  private on = false;
  private handler = (ev: Event) => {
    const target = ev.target as Element | null;
    if (!target || !('closest' in target)) return;
    let el: Element | null = target;
    while (el && !roleOf(el)) el = el.parentElement;
    if (!el) return;
    const role = roleOf(el)!;
    const name = nameOf(el);
    if (!name) { this.speak(UNNAMED_MESSAGE); return; }
    const n = this.steps.length + 1;
    this.steps.push({ id: `s${n}`, action: 'click', params: { role, name }, expect: { role, name } });
  };
  constructor(private root: Document, private speak: (t: string) => void = () => {}) {}
  start() { if (this.on) return; this.on = true; this.steps = []; this.root.addEventListener('click', this.handler, true); }
  stop(): Step[] { if (this.on) { this.root.removeEventListener('click', this.handler, true); this.on = false; } return this.steps; }
}

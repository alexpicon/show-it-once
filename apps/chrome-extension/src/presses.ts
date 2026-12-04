import { findByRoleName, isVisible, isEnabled } from '../../screen-helper/src/a11y.js';
import { clickPresses, typingPresses } from '../../../skeleton/src/presses.js';
import type { Step } from '../../../skeleton/src/skill.js';

const FOCUSABLE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"]),[contenteditable=""],[contenteditable=true]';

/** Visible, usable, focusable elements in page order (positive tabindex is not reordered). */
export function focusOrder(doc: Document): Element[] {
  return Array.from(doc.querySelectorAll(FOCUSABLE)).filter((el) => isVisible(el) && isEnabled(el) && !el.closest('#sio-overlay'));
}

/** 1-based place of an element in the focus order. An element that cannot take focus counts after the focusable ones before it. */
export function focusPosition(doc: Document, el: Element): number {
  let n = 0;
  for (const f of focusOrder(doc)) { if (f === el) return n + 1; if (f.compareDocumentPosition(el) & 4 /* el follows f */) n++; }
  return n + 1;
}

/** About how many presses a step-scanning switch user needs for this step on this page. null if the target is not here. */
export function pressesForStep(doc: Document, step: Step): number | null {
  if (step.action === 'type') return typingPresses(String(step.params.text ?? ''));
  const found = findByRoleName(doc, String(step.params.role ?? ''), String(step.params.name ?? ''), String(step.params.key ?? ''));
  if (found.length !== 1) return null;
  return clickPresses(focusPosition(doc, found[0]));
}

/** The whole job, or null if some step could not be counted. */
export function sumPresses(steps: Step[], counts: Record<string, number | undefined>): number | null {
  let n = 0;
  for (const s of steps) { const c = counts[s.id]; if (typeof c !== 'number') return null; n += c; }
  return n;
}
export const pressWord = (n: number) => `${n} ${n === 1 ? 'press' : 'presses'}`;

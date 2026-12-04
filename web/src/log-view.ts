import type { Step } from '../../skeleton/src/skill.js';

/** What a check looks for, in plain words. */
export function lookedFor(step: Step): string {
  const role = step.expect.role ?? step.params.role;
  const name = step.expect.name ?? step.params.name;
  if (typeof name === 'string' && typeof role === 'string') return `Looked for the '${name}' ${role}`;
  if (step.action === 'alert') return 'Checked that the sound can play';
  if (step.action === 'grip') return 'Checked that the gripper closed on something';
  const c = step.expect.check;
  if (typeof c === 'string' && c.trim()) return `Checked: ${c}`;
  return 'Checked that the world matches the teaching';
}

/** A step in plain words for the timeline ("Pressed Join", not "click Join"). */
export function plainStep(step: Step): string {
  const name = String(step.params.name ?? step.expect.name ?? '').trim();
  switch (step.action) {
    case 'click': return name ? `Pressed ${name}` : 'Pressed a button';
    case 'move': return 'Moved the arm';
    case 'grip': return 'Closed the gripper';
    case 'alert': return 'Played the chime';
    default: return String(step.params.label ?? `${step.action} ${name}`.trim());
  }
}

/** Seconds for a check: one decimal, or "under 0.1 s" when it was too quick to measure. */
export function secsText(secs: number): string {
  return secs < 0.05 ? 'under 0.1 s' : `${secs.toFixed(1)} s`;
}

const SVG = (inner: string) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false">${inner}</svg>`;
/** One shape per state, so the state is never colour only. */
export const GLYPHS: Record<'pending' | 'passed' | 'failed' | 'stopped', { name: string; svg: string }> = {
  passed: { name: 'check', svg: SVG('<path d="M3.5 8.5l3 3 6-7"/>') },
  failed: { name: 'cross', svg: SVG('<path d="M4 4l8 8M12 4l-8 8"/>') },
  stopped: { name: 'square', svg: SVG('<rect x="4.5" y="4.5" width="7" height="7" fill="currentColor"/>') },
  pending: { name: 'ring', svg: SVG('<circle cx="8" cy="8" r="4.5"/>') },
};

export type TimelineState = 'pending' | 'passed' | 'failed' | 'stopped';
export interface Entry { li: HTMLElement }

/** The one log: a vertical timeline of checks. */
export class LogView {
  private title: HTMLElement;
  private badge: HTMLElement;
  private list: HTMLElement;
  /** The page has one live region (the menu's). Finished steps are said through `announce` instead of a second region. */
  constructor(root: HTMLElement, private announce: (text: string) => void = () => {}) {
    const doc = root.ownerDocument;
    root.replaceChildren();
    this.title = doc.createElement('h2');
    this.title.id = 'log-title';
    this.title.textContent = 'Checks';
    this.badge = doc.createElement('p');
    this.badge.className = 'badge';
    this.badge.hidden = true;
    this.list = doc.createElement('ol');
    this.list.className = 'timeline';
    this.list.setAttribute('aria-labelledby', 'log-title');
    root.append(this.title, this.badge, this.list);
  }
  clear(heading: string, recording = false) {
    this.list.replaceChildren();
    this.title.textContent = heading;
    this.badge.hidden = !recording;
    this.badge.textContent = recording ? 'Recording, not live. The arm is not moving now.' : '';
  }
  /** Adds a pending step: a ring dot, its label and what it looks for. */
  begin(label: string, looked = ''): Entry {
    const doc = this.list.ownerDocument;
    const li = doc.createElement('li');
    li.dataset.state = 'pending';
    const mk = (cls: string, text: string, tag: 'span' | 'p' = 'span') => { const e = doc.createElement(tag); e.className = cls; e.textContent = text; return e; };
    const dot = mk('tl-dot', '');
    dot.dataset.glyph = GLYPHS.pending.name;
    dot.innerHTML = GLYPHS.pending.svg;
    dot.setAttribute('aria-hidden', 'true');
    li.append(dot, mk('tl-state', 'Waiting.'), mk('tl-label', label), mk('tl-looked', looked), mk('tl-secs', ''));
    this.list.append(li);
    return { li };
  }
  private set(e: Entry, state: TimelineState, word: string, secs?: number, reason?: string) {
    e.li.dataset.state = state;
    const dot = e.li.querySelector('.tl-dot') as HTMLElement;
    dot.dataset.glyph = GLYPHS[state].name;
    dot.innerHTML = GLYPHS[state].svg;
    e.li.querySelector('.tl-state')!.textContent = word;
    if (secs !== undefined) e.li.querySelector('.tl-secs')!.textContent = secsText(secs);
    if (reason) {
      const p = e.li.ownerDocument.createElement('span');
      p.className = 'tl-reason';
      p.textContent = reason;
      e.li.insertBefore(p, e.li.querySelector('.tl-secs'));
    }
    if (state === 'passed' || state === 'failed') {
      const label = e.li.querySelector('.tl-label')?.textContent ?? '';
      this.announce([label, word, reason ?? ''].map((x) => x.replace(/\.$/, '')).filter(Boolean).join('. ') + '.');
    }
  }
  pass(e: Entry, secs: number) { this.set(e, 'passed', 'Passed.', secs); }
  fail(e: Entry, reason: string, secs: number) { this.set(e, 'failed', 'Failed, stopped.', secs, reason); }
  /** Steps still pending when the job ends were never reached. */
  settle() {
    for (const li of Array.from(this.list.querySelectorAll('li[data-state="pending"]'))) this.set({ li: li as HTMLElement }, 'stopped', 'Stopped.');
  }
  add(label: string, check: 'ok' | string, secs = 0, looked = '') {
    const e = this.begin(label, looked);
    if (check === 'ok') this.pass(e, secs); else this.fail(e, check, secs);
  }
}

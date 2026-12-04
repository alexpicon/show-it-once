import { isFinal, type Skill } from '../../../skeleton/src/skill.js';
import type { Candidate } from './suggest.js';
import { plainReason } from './plain-reason.js';

/** A job nobody marked final (helper unticked it, or an old job) counts its last step as final. */
export function withFinal(skill: Skill): Skill {
  if (skill.steps.length === 0 || skill.steps.some(isFinal)) return skill;
  return { ...skill, steps: skill.steps.map((s, i) => (i === skill.steps.length - 1 ? { ...s, final: true } : s)) };
}

/** What the last rehearsal found, per job. */
export interface JobCheck { at: number; ok: boolean; reason: string; stepId: string; /** when it first broke (this streak) */ since: number; /** when a step could not be found: the best other controls on that page */ candidates?: Candidate[] }

export const MORNING_ALARM = 'sio-morning';
export const DAY_MS = 24 * 60 * 60 * 1000;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
export const isTime = (v: string) => TIME.test(v);

/** The next time the clock shows hh:mm (strictly after now). */
export function nextRunAt(hhmm: string, now: Date): number {
  const m = TIME.exec(hhmm) ?? TIME.exec('07:00')!;
  const t = new Date(now); t.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t.getTime();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function when(at: number, now: Date): string {
  const d = new Date(at);
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / DAY_MS);
  const label = diff === 0 ? 'today' : diff === 1 ? 'yesterday' : `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return `${label} ${time}`;
}

/** "Checked today 7:00 · OK" or "Broken since today 7:00 · I can't find Join." */
export function describeCheck(c: JobCheck | undefined, now: Date): string {
  if (!c) return 'Not checked yet';
  return c.ok ? `Checked ${when(c.at, now)} · OK` : `Broken since ${when(c.since, now)} · ${plainReason(c.reason)}`;
}

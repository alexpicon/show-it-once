import { nextRunAt, isTime, when } from '../../apps/chrome-extension/src/rehearsal.js';

export { nextRunAt, isTime };
export const MORNING_KEY = 'sio.arm.morning.v1';
export const CHECK_KEY = 'sio.arm.check.v1';
export const DEFAULT_MORNING = '07:00';

/** What the last "Is the arm OK?" check found. `since` is when it first went wrong (this streak). */
export interface ArmCheck { at: number; ok: boolean; reason: string; since: number }

export function loadMorning(s: Pick<Storage, 'getItem'>): string {
  try { const v = JSON.parse(s.getItem(MORNING_KEY) ?? 'null'); return typeof v === 'string' && isTime(v) ? v : DEFAULT_MORNING; } catch { return DEFAULT_MORNING; }
}
export function loadCheck(s: Pick<Storage, 'getItem'>): ArmCheck | null {
  try {
    const c = JSON.parse(s.getItem(CHECK_KEY) ?? 'null');
    return c && typeof c.at === 'number' && typeof c.ok === 'boolean' && typeof c.since === 'number' ? { at: c.at, ok: c.ok, reason: String(c.reason ?? ''), since: c.since } : null;
  } catch { return null; }
}
/** First problem of a "Not ready: ..." summary. */
export const reasonOf = (summary: string) => summary.replace(/^Not ready:\s*/, '');

export function nextCheck(prev: ArmCheck | null, ok: boolean, reason: string, now: number): ArmCheck {
  return { at: now, ok, reason, since: !ok && prev && !prev.ok ? prev.since : now };
}
/** "Checked today 7:00 · Ready" or "Not ready since today 7:00 · The medicine bottle isn't on its spot." */
export function describeArm(c: ArmCheck | null, now: Date): string {
  if (!c) return 'Not checked yet';
  return c.ok ? `Checked ${when(c.at, now)} · Ready` : `Not ready since ${when(c.since, now)} · ${c.reason}`;
}

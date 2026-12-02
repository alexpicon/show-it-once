import type { Skill } from '../../skeleton/src/skill.js';

const KEY = 'sio.runs.v1';
export type Runs = Record<string, number>;

export function loadRuns(storage: Pick<Storage, 'getItem'>): Runs {
  try {
    const d = JSON.parse(storage.getItem(KEY) ?? '{}');
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Runs) : {};
  } catch { return {}; }
}
/** Counts one finished run in this browser and returns the new count. */
export function countRun(storage: Storage, id: string): number {
  const runs = loadRuns(storage);
  runs[id] = (Number(runs[id]) || 0) + 1;
  try { storage.setItem(KEY, JSON.stringify(runs)); } catch { /* storage may be blocked */ }
  return runs[id];
}

export const TAGS = { arm: 'ARM', screen: 'SCREEN', mixed: 'ARM + SCREEN', other: 'SOUND' } as const;
const times = (k: number) => `Run ${k} ${k === 1 ? 'time' : 'times'}`;

/** Real data only: nothing here is made up. */
export function rowInfo(skill: Skill, runs: Runs): { line: string; tag: string } {
  const k = Number(runs[skill.id]) || 0;
  const tag = TAGS[skill.kind];
  let line: string;
  if (skill.taught) {
    const d = new Date(skill.taught.at);
    const day = Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { weekday: 'long' });
    line = ['Taught by ' + (skill.taught.by.trim() || 'a helper'), day, `${Math.round(skill.taught.seconds)} s`, times(k)].filter(Boolean).join(' · ');
  } else if (skill.kind === 'arm') line = `Recording of the real arm · ${times(k)}`;
  else if (skill.id.startsWith('demo-')) line = `Comes with the app · ${times(k)}`;
  else line = `Taught here · ${times(k)}`;
  return { line, tag };
}

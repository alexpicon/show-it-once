import type { JobCheck } from './rehearsal.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

export interface Settings { ntfyTopic: string; compare: boolean; scanMs: number; speech: boolean; /** morning check time, hh:mm */ rehearseAt: string; /** how long to wait for the page to prove a job worked, seconds */ successSecs: number }
export const DEFAULT_SETTINGS: Settings = { ntfyTopic: '', compare: false, scanMs: 2000, speech: true, rehearseAt: '07:00', successSecs: 60 };

/** Jobs are kept as skill JSON strings (saveSkill), so what comes back is exactly what the skill format loads. */
export async function listJobs(): Promise<Skill[]> {
  const { jobs } = await chrome.storage.local.get('jobs');
  const out: Skill[] = [];
  for (const text of (Array.isArray(jobs) ? jobs : []) as string[]) {
    const r = loadSkill(text);
    if (r.ok) out.push(r.skill);
  }
  return out;
}

export async function saveJob(skill: Skill): Promise<void> {
  const { jobs } = await chrome.storage.local.get('jobs');
  const list: string[] = Array.isArray(jobs) ? jobs : [];
  const text = saveSkill(skill);
  const i = list.findIndex((t) => { const r = loadSkill(t); return r.ok && r.skill.id === skill.id; });
  if (i >= 0) list[i] = text; else list.push(text);
  await chrome.storage.local.set({ jobs: list });
}

export async function deleteJob(id: string): Promise<void> {
  const { jobs } = await chrome.storage.local.get('jobs');
  const list: string[] = (Array.isArray(jobs) ? jobs : []).filter((t: string) => { const r = loadSkill(t); return !(r.ok && r.skill.id === id); });
  await chrome.storage.local.set({ jobs: list });
}

export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
}
export async function setSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}

export async function getChecks(): Promise<Record<string, JobCheck>> {
  const { checks } = await chrome.storage.local.get('checks');
  return checks ?? {};
}
export async function setCheck(id: string, c: JobCheck): Promise<void> {
  await chrome.storage.local.set({ checks: { ...(await getChecks()), [id]: c } });
}

export async function deleteCheck(id: string): Promise<void> {
  const all = await getChecks(); delete all[id];
  await chrome.storage.local.set({ checks: all });
}

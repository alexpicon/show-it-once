export const SKILL_VERSION = 1;
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export interface Step {
  id: string;
  action: string;
  params: Record<string, Json>;
  expect: Record<string, Json>;
  /** The step that does the real thing (Send, Call, Join, Play, Buy, Delete). A rehearsal never runs it. */
  final?: boolean;
}
export const isFinal = (s: Step): boolean => s.final === true;
/** Who taught a skill, when (ISO date), and how many seconds the teaching took. */
export interface Taught { by: string; at: string; seconds: number }
export interface Skill {
  version: number;
  id: string;
  name: string;
  spokenLabel: string;
  kind: 'arm' | 'screen' | 'mixed' | 'other';
  steps: Step[];
  taught?: Taught;
  /** What the page says when the job worked. Checked after a run. */
  success?: { text: string };
  /** Arm jobs: a small picture of the drop-off spot taken when teaching ended. Checked after a run. */
  after?: { w: number; h: number; data: string };
  /** Arm jobs: a small JPEG data URL of the start spot (under 20 KB) for the Jobs list. Optional; old jobs show a plain tile. */
  thumb?: string;
  /** About how many presses a step-scanning switch user needs to do this by hand. */
  byHand?: number;
}
export const THUMB_MAX_CHARS = 20000;
export const isThumb = (v: unknown): v is string => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length < THUMB_MAX_CHARS;
export type SkillResult = { ok: true; skill: Skill } | { ok: false; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

export function validateSkill(input: unknown): SkillResult {
  if (!isObj(input)) return { ok: false, reason: 'This skill is not a valid skill file.' };
  if (input.version !== SKILL_VERSION)
    return { ok: false, reason: `I don't know skill version ${String(input.version)}.` };
  for (const f of ['id', 'name', 'spokenLabel'])
    if (!nonEmpty(input[f])) return { ok: false, reason: `The skill is missing its ${f}.` };
  if (input.kind !== 'arm' && input.kind !== 'screen' && input.kind !== 'mixed' && input.kind !== 'other')
    return { ok: false, reason: 'The skill kind must be arm, screen, mixed or other.' };
  if (input.taught !== undefined) {
    const t = input.taught;
    if (!isObj(t) || typeof t.by !== 'string' || typeof t.at !== 'string' || typeof t.seconds !== 'number')
      return { ok: false, reason: 'The skill has bad teaching info.' };
  }
  if (input.success !== undefined) {
    const u = input.success;
    if (!isObj(u) || typeof u.text !== 'string') return { ok: false, reason: 'The skill has a bad success text.' };
  }
  if (input.after !== undefined) {
    const a = input.after;
    if (!isObj(a) || typeof a.w !== 'number' || typeof a.h !== 'number' || typeof a.data !== 'string')
      return { ok: false, reason: 'The skill has a bad after picture.' };
  }
  if (input.thumb !== undefined && !isThumb(input.thumb))
    return { ok: false, reason: 'The skill has a bad thumbnail.' };
  if (input.byHand !== undefined && (typeof input.byHand !== 'number' || !Number.isFinite(input.byHand) || input.byHand < 0))
    return { ok: false, reason: 'The skill has a bad by-hand count.' };
  if (!Array.isArray(input.steps)) return { ok: false, reason: 'The skill has no list of steps.' };
  for (let i = 0; i < input.steps.length; i++) {
    const s = input.steps[i];
    const n = i + 1;
    if (!isObj(s)) return { ok: false, reason: `Step ${n} is not valid.` };
    if (!nonEmpty(s.id)) return { ok: false, reason: `Step ${n} is missing its id.` };
    if (!nonEmpty(s.action)) return { ok: false, reason: `Step ${n} is missing its action.` };
    if (!isObj(s.params)) return { ok: false, reason: `Step ${n} is missing its params.` };
    if (s.final !== undefined && typeof s.final !== 'boolean') return { ok: false, reason: `Step ${n} has a bad final mark.` };
    if (!isObj(s.expect)) return { ok: false, reason: `Step ${n} is missing what to check.` };
  }
  return { ok: true, skill: input as unknown as Skill };
}

export function saveSkill(skill: Skill): string {
  return JSON.stringify(skill);
}

export function loadSkill(text: string): SkillResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'This skill file is not readable.' };
  }
  return validateSkill(data);
}

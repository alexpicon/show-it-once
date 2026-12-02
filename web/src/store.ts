import { validateSkill, type Skill } from '../../skeleton/src/skill.js';

const KEY = 'sio.skills.v1';
export const DEMO_PREFIX = 'demo-';

export function loadTaught(storage: Pick<Storage, 'getItem'>): Skill[] {
  try {
    const data = JSON.parse(storage.getItem(KEY) ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.map(validateSkill).flatMap((r) => (r.ok ? [r.skill] : []));
  } catch { return []; }
}

function write(storage: Storage, skills: Skill[]) {
  try { storage.setItem(KEY, JSON.stringify(skills)); } catch { /* storage may be blocked */ }
}

export function saveTaught(storage: Storage, skill: Skill): void {
  write(storage, [...loadTaught(storage).filter((s) => s.id !== skill.id), skill]);
}

/** Shipped skills (demo- ids) cannot be removed. */
export function removeTaught(storage: Storage, id: string): boolean {
  if (id.startsWith(DEMO_PREFIX)) return false;
  write(storage, loadTaught(storage).filter((s) => s.id !== id));
  return true;
}

/** Adds the kind to the menu name and the spoken label. */
export function labelled(skill: Skill): Skill {
  const kind = skill.kind === 'arm' ? 'arm recording' : skill.kind === 'mixed' ? 'mixed job' : skill.kind === 'other' ? 'sound' : 'screen';
  return { ...skill, name: `${skill.name} (${kind})`, spokenLabel: `${skill.spokenLabel}, ${kind}` };
}

/** The name without the kind suffix that labelled() adds. */
export function plainName(name: string): string {
  return name.replace(/ \((arm recording|mixed job|sound|screen)\)$/, '');
}

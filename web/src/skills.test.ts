import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { validateSkill, saveSkill, loadSkill } from '../../skeleton/src/skill.js';
import { ARM_SKILLS, ARM_LOGS, DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

describe('shipped skills', () => {
  it('ships three arm skill files', () => {
    const files = readdirSync('src/skills').filter((f) => /^arm-.*\.json$/.test(f) && f !== 'arm-logs.json');
    expect(files.length).toBe(3);
    for (const f of files) {
      const r = validateSkill(JSON.parse(readFileSync(`src/skills/${f}`, 'utf8')));
      expect(r.ok, f).toBe(true);
    }
  });
  it('every shipped skill validates and round-trips', () => {
    for (const s of [...ARM_SKILLS, ...DEMO_SCREEN_SKILLS]) {
      expect(validateSkill(s).ok, s.id).toBe(true);
      expect(s.id.startsWith('demo-')).toBe(true);
      const back = loadSkill(saveSkill(s));
      expect(back.ok && back.skill).toEqual(s);
    }
  });
  it('arm skills are kind arm, each has a log for every step and a clip', () => {
    expect(ARM_SKILLS.map((s) => s.kind)).toEqual(['arm', 'arm', 'arm']);
    for (const s of ARM_SKILLS) {
      const log = ARM_LOGS[s.id];
      expect(log, s.id).toBeDefined();
      expect(log.clip).toMatch(/^clips\/.*\.mp4$/);
      expect(log.steps.map((l) => l.stepId)).toEqual(s.steps.map((x) => x.id));
      expect(readFileSync(`public/${log.clip}`).length).toBeGreaterThan(0);
    }
  });
});

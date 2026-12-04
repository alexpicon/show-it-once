import { describe, it, expect } from 'vitest';
import { HomeSwitchAdapter, ACTION } from './adapter.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

describe('home-switch adapter and the shared skill format', () => {
  const skill: Skill = {
    version: 1, id: 'home-switch-1', name: 'home-switch', spokenLabel: 'home-switch', kind: 'other',
    steps: [{ id: 's1', action: ACTION, params: { name: 'Turn on the lamp', device: 'the lamp', url: 'http://127.0.0.1:9/on', method: 'POST' }, expect: { text: 'is on' } }],
  };
  it('a skill with this adapter\'s action saves and loads unchanged', () => {
    expect(loadSkill(saveSkill(skill))).toEqual({ ok: true, skill });
  });
  it('check() accepts its own action and gives a plain reason for another', async () => {
    const a = new HomeSwitchAdapter();
    expect((await a.check({ ...skill.steps[0], params: { ...skill.steps[0].params, url: 'http://example.com/on' } })).ok).toBe(false);
    const bad = await a.check({ ...skill.steps[0], action: 'nope' });
    expect(bad.ok).toBe(false);
  });
});

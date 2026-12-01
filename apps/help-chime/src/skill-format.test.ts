import { describe, it, expect } from 'vitest';
import { HelpChimeAdapter, ACTION } from './adapter.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

describe('help-chime adapter and the shared skill format', () => {
  const skill: Skill = {
    version: 1, id: 'help-chime-1', name: 'help-chime', spokenLabel: 'help-chime', kind: 'other',
    steps: [{ id: 's1', action: ACTION, params: {}, expect: {} }],
  };
  it('a skill with this adapter\'s action saves and loads unchanged', () => {
    expect(loadSkill(saveSkill(skill))).toEqual({ ok: true, skill });
  });
  it('check() accepts its own action and gives a plain reason for another', async () => {
    const a = new HelpChimeAdapter({ createContext: () => ({ destination: {}, state: 'running', createOscillator: () => { throw new Error('unused'); }, createGain: () => { throw new Error('unused'); }, close: () => {} }) });
    expect(await a.check(skill.steps[0])).toEqual({ ok: true });
    const bad = await a.check({ ...skill.steps[0], action: 'nope' });
    expect(bad.ok).toBe(false);
  });
});

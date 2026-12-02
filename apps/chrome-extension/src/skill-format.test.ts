// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

describe('extension jobs use the shared skill format', () => {
  it('a typed and clicked job saves and loads unchanged', () => {
    const skill: Skill = { version: 1, id: 'x', name: 'Search', spokenLabel: 'Search', kind: 'screen', taught: { by: 'a helper', at: '2026-01-01T00:00:00.000Z', seconds: 4 },
      steps: [{ id: 's1', action: 'type', params: { role: 'textbox', name: 'Search', text: 'bake off', url: 'https://a.test/' }, expect: { role: 'textbox', name: 'Search' } }] };
    expect(loadSkill(saveSkill(skill))).toEqual({ ok: true, skill });
  });
});

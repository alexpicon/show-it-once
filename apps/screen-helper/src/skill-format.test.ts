// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { ScreenAdapter } from './adapter.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

describe('screen adapter and the shared skill format', () => {
  it('record() steps make a valid skill that saves and loads unchanged', async () => {
    document.body.innerHTML = '<button>Join</button>';
    const a = new ScreenAdapter(document);
    a.startTeaching();
    document.querySelector('button')!.click();
    const steps = await a.record();
    expect(steps).toHaveLength(1);
    const skill: Skill = { version: 1, id: 'scr-x', name: 'Join', spokenLabel: 'Join the call', kind: 'screen', steps };
    expect(loadSkill(saveSkill(skill))).toEqual({ ok: true, skill });
  });
});

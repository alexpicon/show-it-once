import { describe, it, expect } from 'vitest';
import { plainStep } from './log-view.js';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS, ARM_SKILLS } from './skills/demo-skills.js';
import { HELP_CHIME } from './mixed.js';
import type { Step } from '../../skeleton/src/skill.js';

const st = (action: string, params: Record<string, unknown> = {}): Step => ({ id: 'x', action, params, expect: {} });
describe('plain step labels', () => {
  it('maps actions to plain words', () => {
    expect(plainStep(st('click', { name: 'Call Mom' }))).toBe('Pressed Call Mom');
    expect(plainStep(st('click', { name: 'Join' }))).toBe('Pressed Join');
    expect(plainStep(st('move'))).toBe('Moved the arm');
    expect(plainStep(st('grip'))).toBe('Closed the gripper');
    expect(plainStep(st('alert', { label: 'Play the help chime' }))).toBe('Played the chime');
  });
  it('the timeline shows them and keeps the Looked for line', async () => {
    const { app } = boot();
    await app.run(DEMO_SCREEN_SKILLS[0]);
    const li = [...document.querySelectorAll('#log li')];
    expect(li.map((l) => l.querySelector('.tl-label')!.textContent)).toEqual(['Pressed Call Mom', 'Pressed Join']);
    expect(li[0].querySelector('.tl-looked')!.textContent).toMatch(/^Looked for/);
  });
  it('arm and chime steps read plainly too', () => {
    expect(ARM_SKILLS.flatMap((s) => s.steps.map(plainStep)).every((t) => !/^(move|grip|click|press) ?/.test(t))).toBe(true);
    expect(HELP_CHIME.steps.map(plainStep)).toEqual(['Played the chime']);
  });
});

import { MAX_SPEED } from '../../skeleton/src/safety.js';
import type { Skill } from '../../skeleton/src/skill.js';

export const SLOW_KEY = 'sio.arm.slow.v1';
export const SLOW_DIVISOR = 3;
/** What the arm service uses when a step has no speed: DEFAULT_SPEED / JOINT_MAX_SPEED (10 / 30). */
export const DEFAULT_FRACTION = 10 / 30;

export const loadSlow = (s: Pick<Storage, 'getItem'>): boolean => s.getItem(SLOW_KEY) !== 'off';

/** The same job at a third of its normal speed, through each step's speed fraction. Never above the current speed. */
export function slowSkill(skill: Skill): Skill {
  return {
    ...skill,
    steps: skill.steps.map((st) => {
      if (st.action !== 'move' && st.action !== 'grip') return st;
      const base = typeof st.params.speed === 'number' && st.params.speed > 0 ? st.params.speed : DEFAULT_FRACTION;
      return { ...st, params: { ...st.params, speed: Math.min(base, MAX_SPEED) / SLOW_DIVISOR } };
    }),
  };
}

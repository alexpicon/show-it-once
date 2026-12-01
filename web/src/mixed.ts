import type { Skill, Step } from '../../skeleton/src/skill.js';
import callButton from './skills/arm-call-button.json';

/** Id of the recorded arm run whose press step (s2, a real move path) the mixed job reuses. */
export const CALL_BUTTON_ARM_ID = 'demo-arm-call-button';

/** "Call for help": the screen helper calls Mom and joins, then the recorded arm presses the call button. */
export const CALL_FOR_HELP: Skill = {
  version: 1,
  id: 'demo-call-for-help',
  name: 'Call for help',
  spokenLabel: 'Call for help',
  kind: 'mixed',
  steps: [
    { id: 'c1', action: 'click', params: { role: 'button', name: 'Call Mom', page: 'video-call' }, expect: { role: 'button', name: 'Call Mom' } },
    { id: 'c2', action: 'click', params: { role: 'button', name: 'Join', page: 'video-call' }, expect: { role: 'button', name: 'Join' } },
    // The arm goes last: the screen steps are checked first, so a missing button leaves nothing done.
    callButton.steps.find((s) => s.id === 's2') as Step,
  ],
};

/** "Help chime": a loud tone and "I need help". Only the chime adapter is used. */
export const HELP_CHIME: Skill = {
  version: 1,
  id: 'demo-help-chime',
  name: 'Help chime',
  spokenLabel: 'Help chime',
  kind: 'other',
  steps: [{ id: 'a1', action: 'alert', params: { label: 'Play the help chime' }, expect: { check: 'sound available' } }],
};

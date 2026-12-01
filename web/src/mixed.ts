import type { Skill } from '../../skeleton/src/skill.js';

/** Id of the recorded arm run whose "press" step the mixed job reuses. */
export const CALL_BUTTON_ARM_ID = 'demo-arm-call-button';

/** "Call for help": the recorded arm presses the call button, then the screen helper calls Mom and joins. */
export const CALL_FOR_HELP: Skill = {
  version: 1,
  id: 'demo-call-for-help',
  name: 'Call for help',
  spokenLabel: 'Call for help',
  kind: 'mixed',
  steps: [
    { id: 's2', action: 'press', params: { label: 'Press the big call button', speed: 0.3 }, expect: { check: 'camera: button on its mark' } },
    { id: 'c1', action: 'click', params: { role: 'button', name: 'Call Mom', page: 'video-call' }, expect: { role: 'button', name: 'Call Mom' } },
    { id: 'c2', action: 'click', params: { role: 'button', name: 'Join', page: 'video-call' }, expect: { role: 'button', name: 'Join' } },
  ],
};

/** "Help chime": a loud tone and "I need help". Only the chime adapter is used. */
export const HELP_CHIME: Skill = {
  version: 1,
  id: 'demo-help-chime',
  name: 'Help chime',
  spokenLabel: 'Help chime',
  kind: 'mixed',
  steps: [{ id: 'a1', action: 'alert', params: { label: 'Play the help chime' }, expect: { check: 'sound available' } }],
};

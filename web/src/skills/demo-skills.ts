import type { Skill, Step } from '../../../skeleton/src/skill.js';
import pressClock from './arm-press-clock.json';
import callButton from './arm-call-button.json';
import handPen from './arm-hand-pen.json';
import logs from './arm-logs.json';
import type { ArmRecording } from '../recorded-arm-adapter.js';

export const ARM_SKILLS = [pressClock, callButton, handPen] as unknown as Skill[];
export const ARM_LOGS = logs as unknown as Record<string, ArmRecording>;

const click = (page: string, n: number, name: string): Step => ({
  id: `s${n}`, action: 'click', params: { role: 'button', name, page }, expect: { role: 'button', name },
});
const screen = (id: string, name: string, spoken: string, steps: Step[]): Skill =>
  ({ version: 1, id, name, spokenLabel: spoken, kind: 'screen', steps });

export const DEMO_SCREEN_SKILLS: Skill[] = [
  screen('demo-call-mom', 'Start a video call with Mom', 'Start a video call with Mom', [
    click('video-call', 1, 'Call Mom'), click('video-call', 2, 'Join')]),
  screen('demo-play-music', 'Play music', 'Play music', [click('music', 1, 'Play')]),
  screen('demo-message-mom', 'Message Mom', 'Send a message to Mom', [
    click('messages', 1, 'Compose'), click('messages', 2, 'To: Mom'), click('messages', 3, 'Send')]),
];

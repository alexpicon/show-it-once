import type { Step } from '../../../skeleton/src/skill.js';

export type Command =
  | { type: 'record_start' }
  | { type: 'record_stop' }
  | { type: 'check'; step: Step }
  | { type: 'run'; step: Step }
  | { type: 'stop' };

export type Message =
  | { type: 'status'; state: 'idle' | 'recording' | 'running' | 'stopped' }
  | { type: 'check_result'; ok: boolean; reason?: string }
  | { type: 'done'; stepId: string }
  | { type: 'recorded'; steps: Step[] }
  | { type: 'error'; reason: string };

export const LOST_CONNECTION = 'I lost the arm connection.';

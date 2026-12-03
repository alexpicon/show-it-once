import type { Json, Step } from '../../../skeleton/src/skill.js';

export type Command =
  | { type: 'record_start' }
  | { type: 'record_stop' }
  | { type: 'check'; step: Step }
  | { type: 'run'; step: Step }
  | { type: 'stop' }
  | { type: 'ready'; jobs?: { id: string; mark?: Json }[] };

export type Message =
  | { type: 'status'; state: 'idle' | 'recording' | 'running' | 'stopped' }
  | { type: 'check_result'; ok: boolean; reason?: string }
  | { type: 'done'; stepId: string }
  | { type: 'recorded'; steps: Step[] }
  | { type: 'ready_result'; ok: boolean; lines: string[]; summary: string; jobs: { id: string; ok: boolean; reason?: string }[] }
  | { type: 'error'; reason: string };

export const LOST_CONNECTION = 'I lost the arm connection.';

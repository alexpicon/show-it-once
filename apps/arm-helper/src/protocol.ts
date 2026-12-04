import type { Json, Step } from '../../../skeleton/src/skill.js';

export type Command =
  | { type: 'record_start' }
  | { type: 'record_stop' }
  | { type: 'check'; step: Step }
  | { type: 'run'; step: Step }
  | { type: 'stop' }
  | { type: 'set_slow'; on: boolean }
  | { type: 'ready'; jobs?: { id: string; mark?: Json }[] }
  | { type: 'picture' }
  | { type: 'proof'; after: Frame }
  | { type: 'marks'; set?: { start?: Box; drop?: Box } };

/** A box on the camera picture, as fractions (0..1) of its width and height. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Frame { w: number; h: number; data: string }
export interface Picture { mime: string; w: number; h: number; data: string }

export type Message =
  | { type: 'status'; state: 'idle' | 'recording' | 'running' | 'stopped' }
  | { type: 'check_result'; ok: boolean; reason?: string }
  | { type: 'done'; stepId: string }
  | { type: 'recorded'; steps: Step[]; after?: Frame; note?: string }
  | { type: 'ready_result'; ok: boolean; lines: string[]; summary: string; jobs: { id: string; ok: boolean; reason?: string }[] }
  | { type: 'proof_result'; skipped: boolean; ok?: boolean; unseen?: boolean; reason?: string }
  | { type: 'picture'; mime: string; w: number; h: number; data: string }
  | { type: 'picture_error'; reason: string }
  | { type: 'marks'; start: Box | null; drop: Box | null }
  | { type: 'slow'; on: boolean }
  | { type: 'stop_failed'; reason: string }
  | { type: 'replaced' }
  | { type: 'error'; reason: string };

export const LOST_CONNECTION = 'I lost the arm connection.';
export const OTHER_TAB = 'This page is open in another tab. Use that one, or reload here.';

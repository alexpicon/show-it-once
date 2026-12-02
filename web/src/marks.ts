import type { Skill } from '../../skeleton/src/skill.js';

/** Our own line drawings: 32px grid, one 1.5px stroke, round caps. No icon library. */
const wrap = (body: string) =>
  `<svg class="mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const MARKS = {
  'chess-clock': wrap('<rect x="4" y="11" width="24" height="15" rx="2.5"/><circle cx="11" cy="18" r="3.5"/><circle cx="21" cy="18" r="3.5"/><path d="M11 18v-1.8M21 18v-1.8M12 11V7h8v4M16 7V5"/>'),
  'call-button': wrap('<circle cx="16" cy="19" r="9"/><path d="M6 27h20"/><path d="M13 19h6M16 16v6"/><path d="M16 6V3M9 8 7.5 6M23 8l1.5-2"/>'),
  pen: wrap('<path d="M22.5 4.5 27.5 9.5 11 26l-6.5 1.5L6 21z"/><path d="M19 8l5 5M6 21l5 5"/>'),
  'video-call': wrap('<rect x="3.5" y="8" width="17" height="16" rx="3"/><path d="M20.5 14.5 28.5 10v12l-8-4.5"/>'),
  music: wrap('<path d="M12 22V7l13-3v15"/><circle cx="9" cy="23" r="3.2"/><circle cx="22" cy="20" r="3.2"/>'),
  message: wrap('<path d="M5 8a2.5 2.5 0 0 1 2.5-2.5h17A2.5 2.5 0 0 1 27 8v11a2.5 2.5 0 0 1-2.5 2.5H14L8 27v-5.5H7.5A2.5 2.5 0 0 1 5 19z"/><path d="M10.5 12h11M10.5 16h7"/>'),
  'call-for-help': wrap('<path d="M16 4 28 26H4z"/><path d="M16 12v7M16 22.6v.4"/>'),
  chime: wrap('<path d="M7 24h18M9 24c0-1 1-3 1-8a6 6 0 0 1 12 0c0 5 1 7 1 8"/><path d="M14 27.5a2.2 2.2 0 0 0 4 0M16 7V4.5"/>'),
  generic: wrap('<circle cx="16" cy="16" r="11"/><path d="M16 16V9M16 16l5 3"/>'),
} as const;
export type MarkName = keyof typeof MARKS;

const BY_ID: Record<string, MarkName> = {
  'demo-arm-press-clock': 'chess-clock',
  'demo-arm-call-button': 'call-button',
  'demo-arm-hand-pen': 'pen',
  'demo-call-mom': 'video-call',
  'demo-play-music': 'music',
  'demo-message-mom': 'message',
  'demo-call-for-help': 'call-for-help',
  'demo-help-chime': 'chime',
};

export function markNameFor(skill: Skill): MarkName {
  if (BY_ID[skill.id]) return BY_ID[skill.id];
  const n = skill.name.toLowerCase();
  if (/call|video/.test(n)) return 'video-call';
  if (/music|play|song/.test(n)) return 'music';
  if (/message|send|text/.test(n)) return 'message';
  return 'generic';
}
export const markFor = (skill: Skill): string => MARKS[markNameFor(skill)];

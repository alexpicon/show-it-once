import type { Skill } from './skill.js';

export const mk = (n = 2, params: Record<string, any> = {}): Skill => ({
  version: 1, id: 'k', name: 'Press clock', spokenLabel: 'Press clock', kind: 'arm',
  steps: Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, action: 'a', params, expect: {} })),
});

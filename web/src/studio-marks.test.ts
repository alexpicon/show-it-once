import { describe, it, expect } from 'vitest';
import { MARKS, markNameFor } from './marks.js';
import { boot } from './test-utils.js';
import { ARM_SKILLS, DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';
import { CALL_FOR_HELP, HELP_CHIME } from './mixed.js';

describe('job marks', () => {
  it('has the eight marks, each on a 32px grid with one 1.5px round stroke', () => {
    const names = ['chess-clock', 'call-button', 'pen', 'video-call', 'music', 'message', 'call-for-help', 'chime'];
    for (const n of names) {
      const svg = MARKS[n as keyof typeof MARKS];
      expect(svg).toContain('viewBox="0 0 32 32"');
      expect(svg).toContain('stroke-width="1.5"');
      expect(svg).toContain('stroke-linecap="round"');
      expect(svg).not.toMatch(/<image|href=|fill="#|stroke-width="(?!1\.5)/);
    }
  });
  it('maps each shipped job to its own mark', () => {
    const all = [...ARM_SKILLS, ...DEMO_SCREEN_SKILLS, CALL_FOR_HELP, HELP_CHIME];
    expect(all.map(markNameFor)).toEqual(['chess-clock', 'call-button', 'pen', 'video-call', 'music', 'message', 'call-for-help', 'chime']);
  });
  it('shows a mark and the plain name in every row, keeping the full aria-label', () => {
    boot();
    const rows = [...document.querySelectorAll('#sio-list [role="option"]')];
    expect(rows.length).toBeGreaterThanOrEqual(8);
    for (const r of rows) {
      expect(r.querySelector('.row-mark svg')).not.toBeNull();
      expect(r.getAttribute('aria-label')).toMatch(/\(/);
      expect(r.querySelector('.row-name')!.textContent).not.toMatch(/\(/);
    }
  });
});

// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mountDemoPage } from './index.js';
import { findByRoleName } from './a11y.js';

const PAGES: Record<string, Array<[string, string]>> = {
  'video-call': [['Call Mom', 'Calling Mom.'], ['Join', 'Joined call with Mom.'], ['Mute', 'Microphone muted.']],
  music: [['Play', 'Playing.'], ['Next', 'Next song.'], ['Volume up', 'Volume up.']],
  messages: [['Compose', 'New message started.'], ['To: Mom', 'To: Mom.'], ['Send', 'Message sent.']],
};
for (const [page, controls] of Object.entries(PAGES)) {
  describe(page, () => {
    const load = () => { document.documentElement.innerHTML = readFileSync(`src/pages/${page}.html`, 'utf8'); mountDemoPage(document); };
    it('has named button controls', () => {
      load();
      for (const [name] of controls) expect(findByRoleName(document, 'button', name).length).toBe(1);
    });
    it('has aria-live status line and lang', () => {
      load();
      const s = document.getElementById('status')!;
      expect(s.getAttribute('aria-live')).toBe('polite'); expect(s.getAttribute('role')).toBe('status');
    });
    it('status reports what happened', () => {
      load();
      for (const [name, msg] of controls) {
        (findByRoleName(document, 'button', name)[0] as HTMLElement).click();
        expect(document.getElementById('status')!.textContent).toBe(msg);
      }
    });
    it('uses only local scripts and styles', () => {
      const h = readFileSync(`src/pages/${page}.html`, 'utf8');
      expect(h).not.toMatch(/https?:\/\//); expect(h).toMatch(/lang="en"/);
    });
  });
}

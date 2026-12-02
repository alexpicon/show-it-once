import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';
import { PAGE_FONTS } from './demo-frame.js';

const css = readFileSync('../apps/screen-helper/src/pages/pages.css', 'utf8');
const doc = () => (document.getElementById('demo-iframe') as HTMLIFrameElement).contentDocument!;
const btn = (n: string) => [...doc().querySelectorAll('button')].find((b) => b.textContent === n)!;
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] }));
afterEach(() => vi.useRealTimers());

describe('live pages', () => {
  it('keep every button name exactly', async () => {
    const { app } = boot();
    const names: Record<string, string[]> = { 'video-call': ['Call Mom', 'Join', 'Mute'], music: ['Play', 'Next', 'Volume up'], messages: ['Compose', 'To: Mom', 'Send'] };
    for (const [page, list] of Object.entries(names)) {
      await app.frame.show(page);
      expect([...doc().querySelectorAll('button')].map((b) => b.textContent)).toEqual(list);
    }
  });
  it('video call: room, big name, state line, self-view, round controls, no face', () => {
    boot();
    expect(doc().querySelector('.room i')).not.toBeNull();
    expect(doc().querySelector('.big')!.textContent).toBe('Mom');
    expect(doc().getElementById('state')!.textContent).toBe('Ready to call');
    expect(doc().querySelector('.selfview')).not.toBeNull();
    expect(doc().querySelectorAll('button.round').length).toBe(3);
    expect(css).toMatch(/\.round\s*\{[^}]*border-radius: 50%/);
    expect(css).toMatch(/\.round\s*\{[^}]*width: 96px; height: 96px/);
    expect(css).toMatch(/\.timer\s*\{[^}]*tabular-nums/);
  });
  it('state line and timer follow the call', () => {
    boot();
    expect(doc().getElementById('timer')!.hidden).toBe(true);
    btn('Call Mom').click();
    expect(doc().getElementById('state')!.textContent).toBe('Ringing her tablet…');
    btn('Join').click();
    expect(doc().getElementById('state')!.textContent).toBe('Connected');
    expect(doc().getElementById('timer')!.hidden).toBe(false);
    vi.advanceTimersByTime(65000);
    expect(doc().getElementById('timer')!.textContent).toBe('1:05');
    btn('Mute').click();
    expect(doc().body.getAttribute('data-muted')).toBe('true');
    expect(doc().getElementById('status')!.textContent).toBe('Microphone muted.');
  });
  it('saved skills still run on the new pages, and the iframe has the local fonts', async () => {
    const { app } = boot();
    const out = await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(doc().getElementById('status')!.textContent).toBe('Joined call with Mom.');
    expect(out).toBeUndefined();
    expect(PAGE_FONTS).toContain('Newsreader');
    expect(PAGE_FONTS).not.toMatch(/https?:\/\/(?!localhost)/);
  });
});

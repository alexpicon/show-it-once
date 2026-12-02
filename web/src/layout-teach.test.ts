import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot, key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const btn = (name: string) => [...($('demo-iframe') as HTMLIFrameElement).contentDocument!.querySelectorAll('button')].find((b) => b.textContent === name)!;
const items = () => [...$('sio-list').children] as HTMLElement[];

describe('teaching state', () => {
  it('"Teach a new job" is a details under the menu, closed by default, holding the tools', () => {
    boot();
    const d = $('teach-section') as HTMLDetailsElement;
    expect(d.tagName).toBe('DETAILS');
    expect(d.open).toBe(false);
    expect(d.querySelector('summary')!.textContent).toBe('Teach a job');
    expect(d.closest('.helpers')).not.toBeNull();
    expect(d.contains($('teach-start'))).toBe(true);
    const fail = [...d.querySelectorAll('h3')].find((h) => h.textContent === 'Make a check fail')!;
    expect(fail.parentElement!.contains($('hide-btn'))).toBe(true);
    expect(fail.parentElement!.contains($('show-all'))).toBe(true);
  });
  it('shows the red banner with a live step count while teaching', () => {
    boot();
    expect($('teach-banner').hidden).toBe(true);
    $('teach-start').click();
    expect($('teach-banner').hidden).toBe(false);
    expect($('teach-banner').textContent).toContain('Recording... click buttons on the page');
    expect($('teach-count').textContent).toBe('Steps recorded: 0');
    btn('Call Mom').click();
    expect($('teach-count').textContent).toBe('Steps recorded: 1');
    btn('Join').click();
    expect($('teach-count').textContent).toBe('Steps recorded: 2');
    expect($('teach-banner').contains($('teach-save'))).toBe(true);
    expect($('teach-banner').contains($('teach-cancel'))).toBe(true);
    expect($('teach-banner').closest('.col-main')).not.toBeNull();
  });
  it('Cancel throws the recording away and nothing lands on the menu or in storage', () => {
    const { app } = boot();
    const before = items().length;
    $('teach-start').click();
    btn('Call Mom').click();
    $('teach-cancel').click();
    return vi.waitFor(() => {
      expect($('teach-banner').hidden).toBe(true);
      expect(items().length).toBe(before);
      expect($('status').textContent).toMatch(/cancelled/);
      expect(app.frame).toBeTruthy();
      expect(document.activeElement).toBe($('sio-list'));
    }).then(() => {
      $('teach-start').click();
      expect($('teach-count').textContent).toBe('Steps recorded: 0');
    });
  });
  it('Save hides the banner, speaks the new job and highlights it once', async () => {
    const { spoken } = boot();
    $('teach-start').click();
    btn('Call Mom').click();
    ($('teach-name') as HTMLInputElement).value = 'Wave hello';
    $('teach-save').click();
    await vi.waitFor(() => expect($('teach-banner').hidden).toBe(true));
    const mine = items().find((c) => c.getAttribute('aria-label') === 'Wave hello (screen)')!;
    expect(mine.classList.contains('sio-highlight')).toBe(true);
    expect(spoken).toContain('Wave hello, screen');
    await vi.advanceTimersByTimeAsync(4100);
    expect(mine.classList.contains('sio-highlight')).toBe(false);
  });
  it('Space and Escape still reach the menu after saving and after cancelling', async () => {
    const { app } = boot();
    $('teach-start').click();
    $('teach-cancel').click();
    await vi.waitFor(() => expect($('teach-banner').hidden).toBe(true));
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
    key('Escape');
    expect(app.menu.scanner.state).not.toBe('scanning');
    $('teach-start').click();
    btn('Join').click();
    ($('teach-name') as HTMLInputElement).value = 'J';
    $('teach-save').click();
    await vi.waitFor(() => expect($('teach-banner').hidden).toBe(true));
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
  });
});

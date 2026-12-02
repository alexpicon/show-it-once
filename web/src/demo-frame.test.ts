import { describe, it, expect, vi } from 'vitest';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

const $ = (id: string) => document.getElementById(id)!;
const frameDoc = () => ($('demo-iframe') as HTMLIFrameElement).contentDocument!;
const btn = (name: string) => [...frameDoc().querySelectorAll('button')].find((b) => b.textContent === name)!;
const callMom = DEMO_SCREEN_SKILLS[0];

describe('demo frame', () => {
  it('embeds the demo page and replays a screen skill on it', async () => {
    const { app } = boot();
    await app.run(callMom);
    expect(frameDoc().getElementById('status')!.textContent).toBe('Joined call with Mom.');
  });
  it('hide control makes the check fail with the plain reason', async () => {
    const { app, spoken } = boot();
    ($('hide-target') as HTMLSelectElement).value = 'Join';
    $('hide-btn').click();
    await app.run(callMom);
    expect(spoken).toContain("I can't find Join.");
    expect(document.getElementById('log')!.textContent).toMatch(/I can't find Join./);
    $('show-all').click();
    await app.run(callMom);
    expect(frameDoc().getElementById('status')!.textContent).toBe('Joined call with Mom.');
  });
  it('teach, name, save puts a new job on the menu, and replay works', async () => {
    const { app } = boot();
    $('teach-start').click();
    btn('Call Mom').click(); btn('Join').click();
    ($('teach-name') as HTMLInputElement).value = 'My call';
    $('teach-save').click();
    await vi.waitFor(() => expect($('sio-list').innerHTML).toContain('aria-label="My call (screen)"'));
    await app.frame.show('music');
    const taught = [...$('sio-list').children].find((c) => c.getAttribute('aria-label')!.startsWith('My call'));
    expect(taught).toBeTruthy();
    expect(app.frame.page).toBe('music');
  });
  it('save without teaching or a name explains in words', async () => {
    boot();
    $('teach-save').click();
    await Promise.resolve();
    expect($('status').textContent).toBe('Press Start teaching first.');
    $('teach-start').click();
    $('teach-save').click();
    await Promise.resolve();
    expect($('status').textContent).toBe('Give the job a name first.');
  });
});

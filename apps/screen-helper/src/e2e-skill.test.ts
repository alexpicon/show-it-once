// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ScreenAdapter } from './adapter.js';
import { mountDemoPage } from './index.js';
import { saveSkill, loadSkill, type Skill } from '../../../skeleton/src/skill.js';
import { Engine } from '../../../skeleton/src/engine.js';

const load = () => { document.documentElement.innerHTML = readFileSync('src/pages/video-call.html', 'utf8'); mountDemoPage(document); };
const click = (name: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent === name)!.click();

describe('start a video call with mom', () => {
  it('records, saves, loads, replays, then fails plainly when Join is gone', async () => {
    load();
    const a = new ScreenAdapter(document);
    a.startTeaching(); click('Call Mom'); click('Join');
    const steps = await a.record();
    const skill: Skill = { version: 1, id: 'call-mom', name: 'Call Mom', spokenLabel: 'Start a video call with Mom', kind: 'screen', steps };
    const loaded = loadSkill(saveSkill(skill));
    expect(loaded.ok).toBe(true); if (!loaded.ok) return;
    expect(loaded.skill.kind).toBe('screen');

    load();
    const speak = vi.fn(); const engine = new Engine(a, { speak });
    const ok = await engine.run(loaded.skill);
    expect(ok.status).toBe('done');
    expect(document.getElementById('status')!.textContent).toBe('Joined call with Mom.');

    load(); document.querySelectorAll('button').forEach((b) => b.textContent === 'Join' && b.remove());
    const bad = await engine.run(loaded.skill);
    expect(bad).toMatchObject({ status: 'failed', reason: "I can't find Join." });
    expect(speak).toHaveBeenCalledWith(expect.stringContaining("I can't find Join."));
    expect(document.getElementById('status')!.textContent).toBe('Calling Mom.');
  });
});

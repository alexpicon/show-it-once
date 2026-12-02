import { describe, it, expect } from 'vitest';
import { boot, memStorage, key } from './test-utils.js';
import { loadRuns } from './rows.js';
import { DEMO_SCREEN_SKILLS, ARM_SKILLS } from './skills/demo-skills.js';

describe('run count rule: only a finished job counts', () => {
  it('a finished job counts once', async () => {
    const st = memStorage();
    const { app } = boot(1000, st);
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(loadRuns(st)[DEMO_SCREEN_SKILLS[0].id]).toBe(1);
  });
  it('a failed check does not count', async () => {
    const st = memStorage();
    const { app } = boot(1000, st);
    app.frame.hide('Join');
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(document.querySelector('#log li[data-state="failed"]')).not.toBeNull();
    expect(loadRuns(st)).toEqual({});
  });
  it('STOP during a job does not count', async () => {
    const st = memStorage();
    const { app } = boot(1000, st);
    const p = app.run(ARM_SKILLS[0]);
    await Promise.resolve();
    key('Escape');
    await p;
    expect(document.getElementById('status')!.textContent).toBe('Stopped.');
    expect(loadRuns(st)).toEqual({});
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(loadRuns(st)).toEqual({ [DEMO_SCREEN_SKILLS[0].id]: 1 });
  });
});

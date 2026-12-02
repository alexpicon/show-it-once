import { describe, it, expect } from 'vitest';
import { rowInfo, countRun, loadRuns } from './rows.js';
import { boot, memStorage } from './test-utils.js';
import { ARM_SKILLS, DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';
import { CALL_FOR_HELP, HELP_CHIME } from './mixed.js';
import { loadTaught, saveTaught } from './store.js';
import type { Skill } from '../../skeleton/src/skill.js';

const $ = (id: string) => document.getElementById(id)!;
const taught: Skill = { version: 1, id: 'taught-1', name: 'Wave', spokenLabel: 'Wave', kind: 'screen', steps: [],
  taught: { by: 'Ana', at: '2026-01-05T12:00:00', seconds: 14 } };

describe('true rows', () => {
  it('tells the real story per kind', () => {
    expect(rowInfo(taught, { 'taught-1': 3 })).toEqual({ line: 'Taught by Ana · Monday · 14 s · Run 3 times', tag: 'SCREEN' });
    expect(rowInfo({ ...taught, taught: { ...taught.taught!, by: ' ' } }, {}).line).toBe('Taught by a helper · Monday · 14 s · Run 0 times');
    expect(rowInfo(DEMO_SCREEN_SKILLS[0], { [DEMO_SCREEN_SKILLS[0].id]: 1 })).toEqual({ line: 'Comes with the app · Run 1 time', tag: 'SCREEN' });
    expect(rowInfo(ARM_SKILLS[0], {})).toEqual({ line: 'Recording of the real arm · Run 0 times', tag: 'ARM' });
    expect(rowInfo(CALL_FOR_HELP, {}).tag).toBe('ARM + SCREEN');
    expect(rowInfo(HELP_CHIME, {}).tag).toBe('SOUND');
  });
  it('counts runs in storage', () => {
    const st = memStorage();
    expect(countRun(st, 'a')).toBe(1);
    expect(countRun(st, 'a')).toBe(2);
    expect(loadRuns(st)).toEqual({ a: 2 });
    st.setItem('sio.runs.v1', 'junk');
    expect(loadRuns(st)).toEqual({});
  });
  it('rows show the line and tag, and a finished run raises the count', async () => {
    const { app } = boot();
    const row = () => document.querySelector('#sio-list [aria-label^="Start a video call"]')!;
    expect(row().querySelector('.row-sub')!.textContent).toBe('Comes with the app · Run 0 times');
    expect(row().querySelector('.row-tag')!.textContent).toBe('SCREEN');
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(row().querySelector('.row-sub')!.textContent).toBe('Comes with the app · Run 1 time');
  });
  it('saving a taught job asks for a name, keeps the teach info, and old skills load', async () => {
    const st = memStorage();
    saveTaught(st, { ...taught, steps: [] });
    expect(loadTaught(st)[0].taught!.by).toBe('Ana');
    const old = { ...taught, id: 'old' } as Partial<Skill>;
    delete old.taught;
    st.setItem('sio.skills.v1', JSON.stringify([old]));
    expect(loadTaught(st)).toHaveLength(1);
    boot();
    expect($('teach-by')).not.toBeNull();
    expect(document.querySelector('label[for="teach-by"]')!.textContent).toBe('Your name (optional)');
  });
  it('a saved teaching carries the name, date and seconds', async () => {
    const st = memStorage();
    const { app } = boot(1000, st);
    app.frame.startTeaching();
    ($('teach-name') as HTMLInputElement).value = 'Wave';
    ($('teach-by') as HTMLInputElement).value = 'Ben';
    [...app.frame.pageDocument.querySelectorAll('button')].find((b) => b.textContent === 'Call Mom')!.click();
    const skill = await app.frame.save();
    expect(skill!.taught!.by).toBe('Ben');
    expect(skill!.taught!.seconds).toBeGreaterThanOrEqual(1);
    expect(loadTaught(st)[0].taught!.by).toBe('Ben');
    expect(document.querySelector('#sio-list [aria-label="Wave (screen)"] .row-sub')!.textContent).toMatch(/^Taught by Ben · \w+day · \d+ s · Run 0 times$/);
  });
});

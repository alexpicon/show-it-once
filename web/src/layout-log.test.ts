import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { LogView } from './log-view.js';
import { bootArm, fakeArm, flush } from './arm-test-kit.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

const $ = (id: string) => document.getElementById(id)!;

describe('one log', () => {
  it('has the old heading and note gone and exactly one log', () => {
    boot();
    expect(readFileSync('index.html', 'utf8')).not.toContain('Arm skills (recordings)');
    expect(document.body.textContent).not.toContain('Arm skills (recordings)');
    expect(document.querySelectorAll('[role="log"]').length).toBe(0);   // the one live region is the menu's
    expect(document.querySelectorAll('#log').length).toBe(1);
  });
  it('sits under the right column demo area and is titled with the job name after a run', async () => {
    const { app } = boot();
    const job = DEMO_SCREEN_SKILLS[0];
    await app.run(job);
    expect($('log').closest('.col-main')!.contains($('stage-view'))).toBe(true);
    expect($('stage-view').nextElementSibling!.contains($('log'))).toBe(true);
    expect($('log-title').textContent).toContain(job.name);
    expect($('log').querySelectorAll('li').length).toBe(job.steps.length);
  });
  it('nothing else prints steps: the second run replaces the entries instead of adding a copy', async () => {
    const { app } = boot();
    await app.run(DEMO_SCREEN_SKILLS[0]);
    await app.run(DEMO_SCREEN_SKILLS[0]);
    expect(document.querySelectorAll('li:not([role])').length).toBe(DEMO_SCREEN_SKILLS[0].steps.length);
  });
});

describe('one live region per page', () => {
  const live = () => document.querySelectorAll('[aria-live], [role="status"], [role="log"], [role="alert"]');
  it('index: exactly one, and a finished check is announced in it', async () => {
    boot();
    expect([...live()].map((e) => e.className)).toEqual(['sio-live']);
    new LogView($('log')).add('Join', 'ok');
    expect(live().length).toBe(1);
  });
  it('the log announces a passed or failed step through the callback it is given', () => {
    boot();
    const said: string[] = [];
    const v = new LogView($('log'), (t) => said.push(t));
    v.add('Pressed Join', 'ok'); v.add('Pressed Mute', "I can't find Mute.");
    expect(said).toEqual(['Pressed Join. Passed.', "Pressed Mute. Failed, stopped. I can't find Mute."]);
  });
  it('arm page: exactly one', async () => {
    bootArm(fakeArm()); await flush();
    expect([...live()].map((e) => e.className)).toEqual(['sio-live']);
  });
});

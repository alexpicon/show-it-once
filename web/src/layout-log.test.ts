import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { DEMO_SCREEN_SKILLS } from './skills/demo-skills.js';

const $ = (id: string) => document.getElementById(id)!;

describe('one log', () => {
  it('has the old heading and note gone and exactly one log', () => {
    boot();
    expect(readFileSync('index.html', 'utf8')).not.toContain('Arm skills (recordings)');
    expect(document.body.textContent).not.toContain('Arm skills (recordings)');
    expect(document.querySelectorAll('[role="log"]').length).toBe(1);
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

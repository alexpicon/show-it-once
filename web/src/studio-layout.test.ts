import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot, key } from './test-utils.js';

const css = readFileSync('src/styles.css', 'utf8');
const $ = (id: string) => document.getElementById(id)!;

describe('studio layout', () => {
  it('top bar has the wordmark with an svg clock hand and STOP on the right', () => {
    boot();
    const bar = document.querySelector('header.topbar')!;
    expect(bar.querySelector('.wordmark')!.textContent).toContain('Show It Once');
    expect(bar.querySelector('.wordmark svg')).not.toBeNull();
    expect(bar.lastElementChild!.contains($('sio-stop'))).toBe(true);
    expect(css).toMatch(/\.topbar\s*\{[^}]*position: sticky/);
  });
  it('Escape still stops from the page', () => {
    const { app } = boot();
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
    key('Escape');
    expect(app.menu.scanner.state).toBe('stopped');
  });
  it('shows the running label and a serif title with an italic tail', async () => {
    const { app } = boot();
    expect($('running-label').textContent).toBe('Ready · Press Space');
    const { DEMO_SCREEN_SKILLS } = await import('./skills/demo-skills.js');
    const p = app.run(DEMO_SCREEN_SKILLS[0]);
    expect($('running-label').textContent).toBe('Running now · Step 1 of 2');
    expect($('job-title').textContent).toBe('Start a video call with Mom');
    expect($('job-title').querySelector('em')!.textContent).toBe('with Mom');
    await p;
    expect($('running-label').textContent).toBe('Ready · Press Space');
  });
  it('has the checks and clip under the page, jobs panel, helper links and a status bar', () => {
    boot();
    const under = document.querySelector('.under')!;
    expect(under.contains($('log')) && under.contains($('clip-card'))).toBe(true);
    expect($('menu').closest('.jobs-panel')).not.toBeNull();
    const helpers = [...document.querySelectorAll('.helpers summary, .helpers .linklike')].map((e) => e.textContent);
    expect(helpers).toEqual(['Teach a job', 'Set up my switch', 'Scan speed']);
    expect($('statusbar')).not.toBeNull();
    expect($('sio-title').textContent).toMatch(/^Jobs · \d+ taught$/);
  });
  it('uses the studio tokens and fonts', () => {
    for (const c of ['#f4f1ea', '#1d1d1b', '#2f5d4a', '#b3261e', 'Newsreader', 'Hanken Grotesk']) expect(css).toContain(c);
    expect(css).not.toMatch(/Inter Tight|backdrop-filter|radial-gradient/);
    // the one approved gradient is the scrim under the hero text (mock.html), so white text stays readable on a photo
    expect(css.replace(/\.hero::after \{[^}]*\}/, '')).not.toMatch(/linear-gradient/);
    expect(css).toMatch(/text-transform: uppercase/);
    expect(css).toMatch(/tabular-nums/);
  });
});

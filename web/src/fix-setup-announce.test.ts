import { describe, it, expect } from 'vitest';
import { bootSetup, $ } from './setup-helpers.js';

const live = () => document.querySelector('.sio-live')!.textContent;

describe('setup announcements', () => {
  it('announces the start and each Press now cue, keeps NOW! and the beep', async () => {
    const b = bootSetup([0]);
    $('setup-open').click();
    expect(live()).toMatch(/^Setup started/);
    await b.advance(1500);
    expect(live()).toBe('Press now');
    expect($('setup-cue').textContent).toMatch(/NOW!/);
    expect(b.cues.length).toBe(1);
    await b.advance(5000);
    await b.advance(1500);
    expect(live()).toBe('Press now');
    expect(b.cues.length).toBe(2);
  });
});

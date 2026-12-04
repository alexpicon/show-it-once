import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootArm, click, fakeArm, flush } from './arm-test-kit.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const css = readFileSync('src/styles.css', 'utf8');

describe('Mark the spots dialog', () => {
  it('is closed at first; the button opens it as a modal dialog, focuses the picture and takes a picture', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    expect($('cam-panel').hidden).toBe(true);
    expect($('cam-panel').getAttribute('role')).toBe('dialog');
    arm.calls.length = 0;
    click('cam-open'); await flush();
    expect($('cam-panel').hidden).toBe(false);
    expect($('cam-open').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe($('cam-stage'));
    expect(arm.calls).toContain('picture');
    expect(($('cam-img') as HTMLImageElement).alt).toBe('Camera picture of the table');
  });
  it('Close hides it and gives focus back to the button that opened it', async () => {
    bootArm(fakeArm()); await flush();
    click('cam-open'); await flush(); click('cam-close');
    expect($('cam-panel').hidden).toBe(true);
    expect($('cam-open').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe($('cam-open'));
  });
  it('keeps New picture, Next corner, Save and the arrow keys for the boxes', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush(); click('cam-next');
    $('cam-stage').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect($('cam-box-start').hidden).toBe(false);
    click('cam-save'); await flush();
    expect(arm.saved.length).toBe(1);
    expect($('cam-new').textContent).toBe('Take a new picture');
  });
  it('the picture area has a fixed shape and the dialog sits under the top bar', () => {
    expect(css).toMatch(/\.cam-stage \{[^}]*aspect-ratio: 4 \/ 3/);
    expect(css).toMatch(/\.cam-dialog \{[^}]*top: 64px/);
    expect(css).toMatch(/\.cam-card #cam-help \{[^}]*height: 7\.5em/);
  });
  it('STOP still works while the dialog is open', async () => {
    const arm = fakeArm(); bootArm(arm); await flush();
    click('cam-open'); await flush(); arm.calls.length = 0;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await flush();
    expect(arm.calls).toContain('stop');
  });
});

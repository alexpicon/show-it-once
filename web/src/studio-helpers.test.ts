import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot, key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());
const $ = (id: string) => document.getElementById(id)!;
const css = readFileSync('src/styles.css', 'utf8');

describe('helper tools', () => {
  it('Teach a job and Scan speed are closed quiet panels that open', () => {
    boot();
    for (const id of ['teach-section', 'speed-section']) {
      const d = $(id) as HTMLDetailsElement;
      expect(d.open).toBe(false);
      d.open = true;
      expect(d.open).toBe(true);
    }
    expect($('speed-section').contains($('sio-speed'))).toBe(true);
    expect($('speed-section').contains($('sio-speech'))).toBe(true);
    expect($('teach-section').contains($('teach-start'))).toBe(true);
  });
  it('the slider still sets the scan time and announces it', () => {
    const { app } = boot(2000);
    ($('sio-speed') as HTMLInputElement).value = '3000';
    $('sio-speed').dispatchEvent(new Event('input'));
    expect(app.menu.scanner.dwellMs).toBe(3000);
    expect(document.querySelector('.sio-live')!.textContent).toBe('Scan time 3000 milliseconds');
  });
  it('the teaching banner still opens with a count, Save and Cancel', async () => {
    boot();
    $('teach-start').click();
    expect($('teach-banner').hidden).toBe(false);
    expect($('teach-count').textContent).toBe('Steps recorded: 0');
    $('teach-cancel').click();
    await vi.advanceTimersByTimeAsync(0);
    expect($('teach-banner').hidden).toBe(true);
  });
  it('the setup screen still opens, and Escape cancels it while Space reaches the menu after', async () => {
    const { app } = boot();
    $('setup-open').click();
    expect($('setup').hidden).toBe(false);
    key('Escape');
    await vi.advanceTimersByTimeAsync(0);
    expect($('setup').hidden).toBe(true);
    key(' ');
    expect(app.menu.scanner.state).toBe('scanning');
  });
  it('panels use hairlines and 48px targets, no heavy boxes', () => {
    expect(css).toMatch(/\.helper summary, \.linklike\s*\{[^}]*min-height: 48px/);
    expect(css).toMatch(/\.setup\s*\{[^}]*border: 1px solid/);
    expect(css).not.toMatch(/border: [2-9]px solid/);
  });
});

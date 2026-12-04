import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { AFTER, bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const css = readFileSync('src/styles.css', 'utf8');
const card = () => document.getElementById('arm-card')!;

describe('arm page polish', () => {
  it('the Jobs panel does not repeat the long safety paragraph; the footer keeps it', async () => {
    bootArm(fakeArm(), { skills: [job()] }); await flush();
    const side = document.querySelector('aside.jobs-panel')!;
    expect(side.textContent).not.toContain("It replays the exact move");
    expect(side.querySelector('.sio-honest')).toBeNull();
    expect(side.querySelector('.press')!.textContent).toMatch(/Space/);
    expect(document.querySelector('footer')!.textContent).toContain("It replays the exact move and can't really see");
  });
});

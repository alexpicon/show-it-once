import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { AFTER, bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const css = readFileSync('src/styles.css', 'utf8');
const card = () => document.getElementById('arm-card')!;

describe('arm page polish', () => {
  it('the done card stays until Close (no auto close)', async () => {
    bootArm(fakeArm(), { skills: [job({ after: AFTER })] }); await flush();
    key(' '); vi.advanceTimersByTime(10); key(' '); await flush();
    expect(card().hidden).toBe(false);
    vi.advanceTimersByTime(60000);
    expect(card().hidden).toBe(false);
    (card().querySelector('button.close') as HTMLElement).click();
    expect(card().hidden).toBe(true);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { AFTER, bootArm, fakeArm, flush, job } from './arm-test-kit.js';
import { key } from './test-utils.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const css = readFileSync('src/styles.css', 'utf8');
const card = () => document.getElementById('arm-card')!;

describe('arm page polish', () => {
  it('the result slot holds a quiet placeholder with Before and After tiles', async () => {
    bootArm(fakeArm(), { skills: [job({ after: AFTER })] }); await flush();
    const slot = document.getElementById('arm-slot')!;
    const empty = slot.querySelector('.proof-empty')!;
    expect(empty).not.toBeNull();
    expect([...empty.querySelectorAll('.shot b')].map((b) => b.textContent)).toEqual(['Before', 'After']);
    expect(empty.textContent).toContain('Your last run shows here, with a picture of the medicine bottle before and the drop-off spot after.');
    expect(css).toMatch(/\.proof-empty \{[^}]*height: 176px[^}]*dashed/);
    expect(css).toMatch(/\.proof:not\(\[hidden\]\) \+ \.proof-empty \{ display: none/);
    expect(card().hidden).toBe(true);   // so the placeholder shows
  });
});

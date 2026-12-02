import { describe, it, expect } from 'vitest';
import { boot, key } from './test-utils.js';
import { HONEST_LINE } from '../../skeleton/src/safety.js';

describe('safety text', () => {
  it('jobs panel has one short line; About has the full text; it shows once in full', () => {
    boot();
    expect(document.getElementById('sio-honest')!.textContent).toBe('Arm jobs are recordings. STOP works when this page is focused.');
    expect(document.getElementById('about')!.textContent).toContain(HONEST_LINE);
    expect(document.body.textContent!.split(HONEST_LINE).length - 1).toBe(1);
  });
  it('speech still reads the full line', () => {
    const { spoken } = boot();
    key(' ');
    expect(spoken).toContain(HONEST_LINE);
  });
});

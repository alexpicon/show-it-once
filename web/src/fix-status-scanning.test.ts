import { describe, it, expect } from 'vitest';
import { boot, key } from './test-utils.js';

describe('status line while scanning', () => {
  it('changes from Press Space to start once scanning begins', () => {
    boot();
    const status = document.getElementById('status')!;
    expect(status.textContent).toBe('Press Space to start.');
    key(' ');
    expect(status.textContent).toBe('Scanning. Press Space when your job lights up.');
  });
});

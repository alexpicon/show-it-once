import { describe, it, expect } from 'vitest';
import { secsText } from './log-view.js';

describe('check times', () => {
  it('says "under 0.1 s" for quick checks and one decimal otherwise', () => {
    expect(secsText(0)).toBe('under 0.1 s');
    expect(secsText(0.049)).toBe('under 0.1 s');
    expect(secsText(0.05)).toBe('0.1 s');
    expect(secsText(0.1)).toBe('0.1 s');
    expect(secsText(1.26)).toBe('1.3 s');
  });
});

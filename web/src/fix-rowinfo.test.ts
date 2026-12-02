import { describe, it, expect } from 'vitest';
import { rowInfo } from './rows.js';
import type { Skill } from '../../skeleton/src/skill.js';

const sk = (id: string, kind: Skill['kind'], taught?: Skill['taught']): Skill => ({ version: 1, id, name: 'x', spokenLabel: 'x', kind, steps: [{ id: 's', action: 'click', params: {}, expect: {} }], ...(taught ? { taught } : {}) });
describe('row info without teach info', () => {
  it('demo- ids come with the app', () => {
    expect(rowInfo(sk('demo-screen-1', 'screen'), { 'demo-screen-1': 2 }).line).toBe('Comes with the app · Run 2 times');
  });
  it('arm recordings say so', () => {
    expect(rowInfo(sk('demo-arm-press-clock', 'arm'), {}).line).toBe('Recording of the real arm · Run 0 times');
  });
  it('an older taught job is not said to come with the app', () => {
    expect(rowInfo(sk('taught-123', 'screen'), { 'taught-123': 3 }).line).toBe('Taught here · Run 3 times');
    expect(rowInfo(sk('taught-124', 'screen'), { 'taught-124': 1 }).line).toBe('Taught here · Run 1 time');
  });
});

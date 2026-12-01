import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

// Steps shaped exactly like the Python service's `recorded` message.
const recorded = [
  { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0], [5, 2, 1, 0, 0]] }, expect: { mark: { w: 8, h: 8, data: 'AAAA' } } },
  { id: 's2', action: 'grip', params: { close: true }, expect: {} },
];

describe('arm adapter and the shared skill format', () => {
  it('record() steps make a valid skill that saves and loads unchanged', async () => {
    const sock: SocketLike = {
      readyState: 1, send(d) { if (JSON.parse(d).type === 'record_stop') queueMicrotask(() => sock.onmessage?.({ data: JSON.stringify({ type: 'recorded', steps: recorded }) })); },
      close() {}, onopen: null, onmessage: null, onclose: null, onerror: null,
    };
    const steps = await new ArmAdapter({ socketFactory: () => { queueMicrotask(() => sock.onopen?.()); return sock; } }).record();
    const skill: Skill = { version: 1, id: 'arm-x', name: 'Press clock', spokenLabel: 'Press the clock', kind: 'arm', steps };
    const back = loadSkill(saveSkill(skill));
    expect(back).toEqual({ ok: true, skill });
  });
});

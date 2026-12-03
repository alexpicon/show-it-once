import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';

/** A socket that answers each command with a canned message. */
function adapterWith(answers: Record<string, object>) {
  const sent: any[] = [];
  const sock: SocketLike = {
    readyState: 1, close() {}, onopen: null, onmessage: null, onclose: null, onerror: null,
    send(d) { const c = JSON.parse(d); sent.push(c); const a = answers[c.type]; if (a) queueMicrotask(() => sock.onmessage?.({ data: JSON.stringify(a) })); },
  };
  return { sent, arm: new ArmAdapter({ socketFactory: () => { queueMicrotask(() => sock.onopen?.()); return sock; } }) };
}

describe('arm adapter: read-only commands', () => {
  it('ready, picture, marks and proof only ask; none sends a run or a move', async () => {
    const after = { w: 8, h: 8, data: 'AA' };
    const { arm, sent } = adapterWith({
      ready: { type: 'ready_result', ok: true, lines: ['x'], summary: 'Ready', jobs: [] },
      picture: { type: 'picture', mime: 'image/png', w: 1, h: 1, data: 'AA' },
      marks: { type: 'marks', start: null, drop: null },
      proof: { type: 'proof_result', skipped: false, ok: true },
      record_stop: { type: 'recorded', steps: [], after },
    });
    expect((await arm.ready()).summary).toBe('Ready');
    expect((await arm.picture()).mime).toBe('image/png');
    expect(await arm.marks({ start: { x: 0, y: 0, w: 0.5, h: 0.5 } })).toEqual({ start: null, drop: null });
    expect(await arm.proof(after)).toEqual({ skipped: false, ok: true, unseen: undefined, reason: undefined });
    await arm.record();
    expect(arm.takeAfter()).toEqual(after);
    expect(arm.takeAfter()).toBeNull();
    expect(sent.map((c) => c.type)).toEqual(['ready', 'picture', 'marks', 'proof', 'record_stop']);
  });
  it('an error from the service is thrown in plain words', async () => {
    const { arm } = adapterWith({ ready: { type: 'error', reason: "I'm busy. Press STOP first." } });
    await expect(arm.ready()).rejects.toThrow("I'm busy. Press STOP first.");
  });
});

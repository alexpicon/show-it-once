import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

class Sock implements SocketLike {
  readyState = 0; sent: any[] = [];
  onopen: any = null; onmessage: any = null; onclose: any = null; onerror: any = null;
  constructor() { queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
  send(d: string) {
    const c = JSON.parse(d); this.sent.push(c);
    queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(c.type === 'set_slow' ? { type: 'slow', on: c.on } : { type: 'done', stepId: c.step?.id }) }));
  }
  close() {}
}
const step: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: {} };

describe('Slow mode goes to the service', () => {
  it('setSlow sends set_slow, and run repeats it first', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    await a.setSlow(false);
    await a.run(step);
    expect(s.sent.map((c) => c.type)).toEqual(['set_slow', 'set_slow', 'run']);
    expect(s.sent[1]).toEqual({ type: 'set_slow', on: false });
  });
  it('without setSlow the adapter sends nothing extra', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    await a.run(step);
    expect(s.sent.map((c) => c.type)).toEqual(['run']);
  });
});

describe('stop_failed reaches the page', () => {
  it('calls onStopFailed with the service sentence, even with nothing waiting', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    const got: string[] = [];
    a.onStopFailed((r) => got.push(r));
    await a.setSlow(true);
    s.onmessage({ data: JSON.stringify({ type: 'stop_failed', reason: "I couldn't confirm the arm stopped. Switch off the power." }) });
    expect(got).toEqual(["I couldn't confirm the arm stopped. Switch off the power."]);
  });
});

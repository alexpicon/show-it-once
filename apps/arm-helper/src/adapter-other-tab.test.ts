import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';
import { OTHER_TAB } from './protocol.js';
import type { Step } from '../../../skeleton/src/skill.js';

class Sock implements SocketLike {
  readyState = 0; sent: any[] = [];
  onopen: any = null; onmessage: any = null; onclose: any = null; onerror: any = null;
  constructor() { queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
  send(d: string) { this.sent.push(JSON.parse(d)); }
  say(m: object) { this.onmessage?.({ data: JSON.stringify(m) }); }
  close() { this.readyState = 3; this.onclose?.(); }
}
const step: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: {} };
const wait = () => new Promise((r) => setTimeout(r, 5));

describe('older page after a second page connects', () => {
  it('says it is open in another tab, not that the arm was lost', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s, checkTimeoutMs: 200 });
    const p = a.check(step); await wait();
    s.say({ type: 'replaced' });
    expect(await p).toEqual({ ok: false, reason: OTHER_TAB });
    s.close();
    expect(await a.check(step)).toEqual({ ok: false, reason: OTHER_TAB });
    await expect(a.picture()).rejects.toThrow(OTHER_TAB);
  });
  it('the message is the agreed words', () => {
    expect(OTHER_TAB).toBe('This page is open in another tab. Use that one, or reload here.');
  });
  it('STOP still goes out from the older page', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s, checkTimeoutMs: 200 });
    const p = a.picture().catch(() => 0); await wait(); s.say({ type: 'replaced' }); await p;
    await a.stop();
    expect(s.sent.at(-1)).toEqual({ type: 'stop' });
  });
});

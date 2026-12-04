import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';

class Sock implements SocketLike {
  readyState = 0; sent: any[] = [];
  onopen: any = null; onmessage: any = null; onclose: any = null; onerror: any = null;
  constructor() { queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
  send(d: string) { this.sent.push(JSON.parse(d)); }
  say(m: object) { this.onmessage?.({ data: JSON.stringify(m) }); }
  close() { this.readyState = 3; this.onclose?.(); }
}
const wait = () => new Promise((r) => setTimeout(r, 5));
const step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: {} } as any;

describe('picture_error', () => {
  it('picture() rejects with the plain reason', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    const p = a.picture(); const r = expect(p).rejects.toThrow("I can't see the camera.");
    await wait(); s.say({ type: 'picture_error', reason: "I can't see the camera." }); await r;
  });
  it('picture() ignores a plain error meant for another command', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    let state = 'pending'; const p = a.picture().then(() => (state = 'ok'), () => (state = 'failed'));
    await wait(); s.say({ type: 'error', reason: 'nope' }); await wait();
    expect(state).toBe('pending');
    s.say({ type: 'picture', mime: 'image/png', w: 1, h: 1, data: 'AA' }); await p;
    expect(state).toBe('ok');
  });
  it('a picture_error does not fail record()', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    const st = a.startTeaching(); await wait(); s.say({ type: 'status', state: 'recording' }); await st;
    const rec = a.record(); await wait();
    s.say({ type: 'picture_error', reason: 'cam' }); await wait();
    s.say({ type: 'recorded', steps: [step] });
    expect(await rec).toEqual([step]);
  });
  it('a picture_error does not fail a run', async () => {
    const s = new Sock(); const a = new ArmAdapter({ socketFactory: () => s });
    const r = a.run(step); await wait();
    s.say({ type: 'picture_error', reason: 'cam' }); await wait();
    s.say({ type: 'done', stepId: 's1' });
    await expect(r).resolves.toBeUndefined();
  });
});

import { describe, it, expect } from 'vitest';
import { ArmAdapter, type SocketLike } from './adapter.js';
import { validateSkill, loadSkill, saveSkill, type Step } from '../../../skeleton/src/skill.js';

class MockSocket implements SocketLike {
  readyState = 0;
  sent: any[] = [];
  onopen: any = null; onmessage: any = null; onclose: any = null; onerror: any = null;
  constructor(public reply: (cmd: any, s: MockSocket) => void = () => {}, open = true) {
    if (open) queueMicrotask(() => this.open());
  }
  open() { this.readyState = 1; this.onopen?.(); }
  send(d: string) { const c = JSON.parse(d); this.sent.push(c); queueMicrotask(() => this.reply(c, this)); }
  say(m: object) { this.onmessage?.({ data: JSON.stringify(m) }); }
  close() { this.readyState = 3; this.onclose?.(); }
}
const step: Step = { id: 's1', action: 'move', params: { path: [[0, 0, 0, 0, 0]] }, expect: {} };
const make = (reply: any, extra = {}) => {
  const sock = new MockSocket(reply);
  return { sock, a: new ArmAdapter({ socketFactory: () => sock, checkTimeoutMs: 30, runTimeoutMs: 60, ...extra }) };
};

describe('ArmAdapter', () => {
  it('check ok and failing reason pass through', async () => {
    const { a } = make((c: any, s: MockSocket) => s.say({ type: 'check_result', ok: false, reason: "The medicine bottle isn't on its spot." }));
    expect(await a.check(step)).toEqual({ ok: false, reason: "The medicine bottle isn't on its spot." });
    const b = make((c: any, s: MockSocket) => s.say({ type: 'check_result', ok: true }));
    expect(await b.a.check(step)).toEqual({ ok: true });
    expect(b.sock.sent[0]).toEqual({ type: 'check', step });
  });

  it('closed socket gives the lost-connection reason', async () => {
    const { a } = make((c: any, s: MockSocket) => s.close());
    expect(await a.check(step)).toEqual({ ok: false, reason: 'I lost the arm connection.' });
  });

  it('never-opening socket and no reply both give the lost-connection reason', async () => {
    const never = new MockSocket(() => {}, false);
    const a = new ArmAdapter({ socketFactory: () => never, checkTimeoutMs: 20 });
    expect(await a.check(step)).toEqual({ ok: false, reason: 'I lost the arm connection.' });
    const silent = make(() => {});
    expect(await silent.a.check(step)).toEqual({ ok: false, reason: 'I lost the arm connection.' });
  });

  it('factory that throws is a lost connection', async () => {
    const a = new ArmAdapter({ socketFactory: () => { throw new Error('x'); } });
    expect((await a.check(step)).ok).toBe(false);
  });

  it('run resolves on done and rejects with the service reason', async () => {
    const ok = make((c: any, s: MockSocket) => s.say({ type: 'done', stepId: 's1' }));
    await expect(ok.a.run(step)).resolves.toBeUndefined();
    const miss = make((c: any, s: MockSocket) => s.say({ type: 'check_result', ok: false, reason: 'I missed it.' }));
    await expect(miss.a.run(step)).rejects.toThrow('I missed it.');
    const err = make((c: any, s: MockSocket) => s.say({ type: 'error', reason: 'nope' }));
    await expect(err.a.run(step)).rejects.toThrow('nope');
    const lost = make((c: any, s: MockSocket) => s.close());
    await expect(lost.a.run(step)).rejects.toThrow('I lost the arm connection.');
  });

  it('record returns steps that match the skill format', async () => {
    const steps = [
      { id: 's1', action: 'move', params: { path: [[1, 2, 3, 4, 5]] }, expect: { mark: { w: 1, h: 1, data: 'AA==' } } },
      { id: 's2', action: 'grip', params: { close: true }, expect: {} },
    ];
    const { a, sock } = make((c: any, s: MockSocket) => {
      if (c.type === 'record_start') s.say({ type: 'status', state: 'recording' });
      if (c.type === 'record_stop') s.say({ type: 'recorded', steps });
    });
    await a.startTeaching();
    const got = await a.record();
    expect(sock.sent.map((c) => c.type)).toEqual(['record_start', 'record_stop']);
    const skill = { version: 1, id: 'k', name: 'Press', spokenLabel: 'Press', kind: 'arm', steps: got };
    expect(validateSkill(skill).ok).toBe(true);
    const back = loadSkill(saveSkill(skill as any));
    expect(back.ok && back.skill.steps).toEqual(steps);
  });

  it('record rejects with the service reason', async () => {
    const { a } = make((c: any, s: MockSocket) => s.say({ type: 'error', reason: "I'm not recording." }));
    await expect(a.record()).rejects.toThrow("I'm not recording.");
  });

  it('stop is sent at once while a run is waiting', async () => {
    const { a, sock } = make(() => {});
    const p = a.run(step).catch((e) => e);
    await new Promise((r) => setTimeout(r, 5));
    await a.stop();
    expect(sock.sent.map((c) => c.type)).toEqual(['run', 'stop']);
    sock.say({ type: 'status', state: 'stopped' });
    expect((await p).message).toBe('The arm stopped.');
  });

  it('stop with no service does not throw or hang', async () => {
    const a = new ArmAdapter({ socketFactory: () => { throw new Error('x'); } });
    await expect(a.stop()).resolves.toBeUndefined();
  });
});

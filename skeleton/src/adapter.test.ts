import { it, expect } from 'vitest';
import type { Adapter } from './adapter.js';
import { FakeAdapter } from './fake-adapter.js';

it('fake adapter satisfies the interface and records calls', async () => {
  const a: Adapter = new FakeAdapter();
  const step = { id: 's1', action: 'x', params: {}, expect: {} };
  await a.record(); expect(await a.check(step)).toEqual({ ok: true }); await a.run(step); await a.stop();
  expect((a as FakeAdapter).calls).toEqual(['record', 'check:s1', 'run:s1', 'stop']);
});

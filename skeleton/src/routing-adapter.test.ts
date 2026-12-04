import { describe, it, expect } from 'vitest';
import { RoutingAdapter } from './routing-adapter.js';
import { FakeAdapter } from './fake-adapter.js';
import { Engine } from './engine.js';
import type { Skill, Step } from './skill.js';

const st = (id: string, action: string): Step => ({ id, action, params: {}, expect: {} });
const mixed = (steps: Step[]): Skill => ({ version: 1, id: 'm', name: 'Mixed', spokenLabel: 'Mixed', kind: 'mixed', steps });
const setup = () => {
  const arm = new FakeAdapter(), screen = new FakeAdapter();
  const spoken: string[] = [];
  const router = new RoutingAdapter({ arm, screen });
  return { arm, screen, router, spoken, io: { speak: (t: string) => void spoken.push(t) } };
};

describe('RoutingAdapter', () => {
  it('routes check and run by action', async () => {
    const { arm, screen, io, router } = setup();
    const out = await new Engine(router, io).run(mixed([st('a', 'move'), st('b', 'click'), st('c', 'grip')]));
    expect(out.status).toBe('done');
    expect(arm.calls).toEqual(['check:a', 'run:a', 'check:c', 'run:c']);
    expect(screen.calls).toEqual(['check:b', 'run:b']);
  });
  it('an unknown action fails with a spoken reason and runs nothing', async () => {
    const { arm, screen, io, router, spoken } = setup();
    const out = await new Engine(router, io).run(mixed([st('a', 'dance')]));
    expect(out.status).toBe('failed');
    expect(spoken).toContain('I don\'t know how to do "dance".');
    expect(arm.calls.filter((c) => c.startsWith('run'))).toEqual([]);
    expect(screen.calls.filter((c) => c.startsWith('run'))).toEqual([]);
  });
  it('a failed check on the screen part stops the job with its reason', async () => {
    const { screen, io, router, spoken } = setup();
    screen.checkResult = () => ({ ok: false, reason: 'I can\'t find Join.' });
    const out = await new Engine(router, io).run(mixed([st('a', 'move'), st('b', 'click')]));
    expect(out.status).toBe('failed');
    expect(spoken).toContain('I can\'t find Join.');
  });
  it('record is not supported', async () => {
    await expect(setup().router.record()).rejects.toThrow(/cannot be taught/);
  });
  for (const [name, action] of [['an arm step', 'move'], ['a screen step', 'click']] as const) {
    it(`STOP reaches all adapters during ${name}, even if one throws`, async () => {
      const { arm, screen, io, router } = setup();
      arm.stopImpl = () => { throw new Error('arm stop failed'); };
      const owner = action === 'move' ? arm : screen;
      owner.runImpl = () => new Promise(() => {});
      const engine = new Engine(router, io);
      const p = engine.run(mixed([st('a', action)]));
      await new Promise((r) => setTimeout(r, 10));
      await engine.stop();
      expect((await p).status).toBe('stopped');
      expect(arm.calls).toContain('stop');
      expect(screen.calls).toContain('stop');
    });
  }
  it('press is not an action anyone owns (the real arm only does move and grip)', async () => {
    const { arm, io, router } = setup();
    const out = await new Engine(router, io).run(mixed([st('a', 'press')]));
    expect(out.status).toBe('failed');
    expect(arm.calls.filter((c) => c.startsWith('run'))).toEqual([]);
  });
});

describe('RoutingAdapter owners', () => {
  it('a mixed job routes `call` to home-switch', async () => {
    const arm = new FakeAdapter(), hs = new FakeAdapter();
    const spoken: string[] = [];
    const out = await new Engine(new RoutingAdapter({ arm, 'home-switch': hs }), { speak: (t: string) => void spoken.push(t) })
      .run(mixed([st('a', 'move'), st('b', 'call')]));
    expect(out.status).toBe('done');
    expect(hs.calls).toEqual(['check:b', 'run:b']);
    expect(arm.calls).toEqual(['check:a', 'run:a']);
  });
});

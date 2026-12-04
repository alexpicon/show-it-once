import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadSkill, saveSkill, validateSkill, type Json, type Skill } from './skill.js';

const json: fc.Arbitrary<Json> = fc.letrec((t) => ({
  v: fc.oneof(
    { depthSize: 'small' },
    fc.constant(null), fc.boolean(), fc.integer(), fc.string(),
    fc.array(t('v') as fc.Arbitrary<Json>, { maxLength: 3 }),
    fc.dictionary(fc.string().filter((k) => k !== '__proto__'), t('v') as fc.Arbitrary<Json>, { maxKeys: 3 }),
  ),
})).v as fc.Arbitrary<Json>;
const rec = fc.dictionary(fc.string().filter((k) => k !== '__proto__'), json, { maxKeys: 3 });
const ne = fc.string({ minLength: 1 }).filter((s) => s.trim() !== '');
const step = fc.oneof(
  fc.record({ id: ne, action: ne, params: rec, expect: rec }),
  fc.record({ id: ne, action: ne, params: rec, expect: rec, final: fc.boolean() }),
);
const taught = fc.record({ by: fc.string(), at: fc.string(), seconds: fc.integer({ min: 0, max: 9999 }) });
const base: fc.Arbitrary<Skill> = fc.record({
  version: fc.constant(1), id: ne, name: ne, spokenLabel: ne,
  kind: fc.constantFrom('arm' as const, 'screen' as const, 'mixed' as const, 'other' as const),
  steps: fc.array(step, { maxLength: 4 }),
});
const skill: fc.Arbitrary<Skill> = fc.oneof(base, fc.tuple(base, taught).map(([s, t]) => ({ ...s, taught: t })), fc.tuple(base, ne).map(([s, text]) => ({ ...s, success: { text } })), fc.tuple(base, fc.nat(500)).map(([s, byHand]) => ({ ...s, byHand })), fc.tuple(base, fc.nat(64), fc.nat(64), fc.string()).map(([s, w, h, data]) => ({ ...s, after: { w, h, data } })), fc.tuple(base, fc.base64String({ maxLength: 200 })).map(([s, b]) => ({ ...s, thumb: `data:image/jpeg;base64,${b}` })));

describe('skill format', () => {
  it('round trips', () => {
    fc.assert(fc.property(skill, (s) => {
      const r = loadSkill(saveSkill(s));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.skill).toEqual(s);
    }));
  });
  it('an after picture is optional, and a bad one is refused', () => {
    const old = { version: 1, id: 'a', name: 'n', spokenLabel: 'l', kind: 'arm', steps: [] };
    expect(validateSkill(old).ok).toBe(true);
    expect(validateSkill({ ...old, after: { w: 8, h: 8, data: 'AA' } }).ok).toBe(true);
    expect(validateSkill({ ...old, after: 'x' }).ok).toBe(false);
  });
  it('old skills without final still load, and a bad final is refused', () => {
    const old = { version: 1, id: 'a', name: 'n', spokenLabel: 'l', kind: 'screen', steps: [{ id: 's', action: 'click', params: {}, expect: {} }] };
    const r = loadSkill(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) expect('final' in r.skill.steps[0]).toBe(false);
    expect(validateSkill({ ...old, steps: [{ ...old.steps[0], final: 'yes' }] }).ok).toBe(false);
  });
  const good: Skill = { version: 1, id: 'a', name: 'n', spokenLabel: 'l', kind: 'arm', steps: [] };
  it('rejects bad input with a reason', () => {
    for (const bad of [null, 5, [], {}, { ...good, version: 2 }, { ...good, kind: 'x' }, { ...good, name: '' },
      { ...good, steps: 'no' }, { ...good, steps: [{ id: 's' }] },
      { ...good, steps: [{ id: 's', action: 'a', params: {} }] }]) {
      const r = validateSkill(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(5);
    }
  });
  it('old skills without teaching info still load, bad teaching info is refused', () => {
    expect(validateSkill(good).ok).toBe(true);
    expect(validateSkill({ ...good, taught: { by: 'Ana', at: '2026-01-05T10:00:00Z', seconds: 12 } }).ok).toBe(true);
    expect(validateSkill({ ...good, taught: 'Ana' }).ok).toBe(false);
  });
  it('rejects unreadable text and unknown version', () => {
    expect(loadSkill('{nope').ok).toBe(false);
    const r = loadSkill(JSON.stringify({ ...good, version: 99 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('99');
  });
});

describe('thumbnail field', () => {
  const ok = { version: 1, id: 'a', name: 'A', spokenLabel: 'A', kind: 'arm', steps: [] };
  it('is optional: a skill without it is valid', () => { expect(validateSkill(ok).ok).toBe(true); });
  it('accepts a small JPEG data URL', () => { expect(validateSkill({ ...ok, thumb: 'data:image/jpeg;base64,AAAA' }).ok).toBe(true); });
  it('rejects other types, non-strings and anything of 20 KB or more', () => {
    for (const thumb of ['data:image/png;base64,AAAA', 42, 'http://x/y.jpg', `data:image/jpeg;base64,${'A'.repeat(20000)}`])
      expect(validateSkill({ ...ok, thumb }).ok).toBe(false);
  });
});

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
const step = fc.record({ id: ne, action: ne, params: rec, expect: rec });
const skill: fc.Arbitrary<Skill> = fc.record({
  version: fc.constant(1), id: ne, name: ne, spokenLabel: ne,
  kind: fc.constantFrom('arm' as const, 'screen' as const, 'mixed' as const, 'other' as const),
  steps: fc.array(step, { maxLength: 4 }),
});

describe('skill format', () => {
  it('round trips', () => {
    fc.assert(fc.property(skill, (s) => {
      const r = loadSkill(saveSkill(s));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.skill).toEqual(s);
    }));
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
  it('rejects unreadable text and unknown version', () => {
    expect(loadSkill('{nope').ok).toBe(false);
    const r = loadSkill(JSON.stringify({ ...good, version: 99 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('99');
  });
});

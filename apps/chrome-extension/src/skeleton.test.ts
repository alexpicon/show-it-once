// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { existsSync, readFileSync } from 'node:fs';
import { makeFakeChrome } from './fake-chrome.js';
import { listJobs, saveJob, deleteJob } from './storage.js';
import type { Skill } from '../../../skeleton/src/skill.js';

import { resolve } from 'node:path';
const here = (p: string) => resolve(process.cwd(), p);
const manifest = JSON.parse(readFileSync(here('public/manifest.json'), 'utf8'));

describe('manifest', () => {
  it('is MV3 with panel, content script, worker and the permissions', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.side_panel.default_path).toBe('sidepanel.html');
    expect(manifest.background.service_worker).toBe('background.js');
    expect(manifest.content_scripts[0].matches).toEqual(['http://*/*', 'https://*/*']);
    expect([...manifest.permissions].sort()).toEqual(['alarms', 'notifications', 'scripting', 'sidePanel', 'storage', 'tabs']);
  });
  it('has the toolbar icon files', () => {
    for (const p of Object.values<string>(manifest.action.default_icon)) expect(existsSync(here(`public/${p}`))).toBe(true);
    for (const p of Object.values<string>(manifest.icons)) expect(existsSync(here(`public/${p}`))).toBe(true);
  });
});

const json = fc.letrec((t) => ({
  v: fc.oneof({ depthSize: 'small' }, fc.constant(null), fc.boolean(), fc.integer(), fc.string(), fc.array(t('v'), { maxLength: 3 }), fc.dictionary(fc.string().filter((k) => k !== '__proto__'), t('v'), { maxKeys: 3 })),
})).v as fc.Arbitrary<any>;
const step = fc.record({ id: fc.string({ minLength: 1 }).filter((s) => s.trim() !== ''), action: fc.constantFrom('click', 'type'), params: fc.dictionary(fc.string().filter((k) => k !== '__proto__'), json, { maxKeys: 3 }), expect: fc.dictionary(fc.string().filter((k) => k !== '__proto__'), json, { maxKeys: 3 }) });
const nonEmpty = fc.string({ minLength: 1 }).filter((s) => s.trim() !== '');
const skill: fc.Arbitrary<Skill> = fc.record({ version: fc.constant(1), id: nonEmpty, name: nonEmpty, spokenLabel: nonEmpty, kind: fc.constant('screen' as const), steps: fc.array(step, { maxLength: 4 }) });

describe('jobs in chrome.storage.local', () => {
  beforeEach(() => { (globalThis as any).chrome = makeFakeChrome(); });
  it('round trips any skill (property)', async () => {
    await fc.assert(fc.asyncProperty(skill, async (s) => {
      (globalThis as any).chrome = makeFakeChrome();
      await saveJob(s);
      expect(await listJobs()).toEqual([JSON.parse(JSON.stringify(s))]);
    }), { numRuns: 60 });
  });
  it('saving the same id replaces; delete removes', async () => {
    const s: Skill = { version: 1, id: 'a', name: 'A', spokenLabel: 'A', kind: 'screen', steps: [] };
    await saveJob(s); await saveJob({ ...s, name: 'B' });
    expect((await listJobs()).map((j) => j.name)).toEqual(['B']);
    await deleteJob('a');
    expect(await listJobs()).toEqual([]);
  });
});

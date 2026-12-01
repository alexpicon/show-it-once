import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(__dirname, '../../.kiro/hooks/scripts/new-adapter.sh');
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'sio-scaffold-'));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ workspaces: ['skeleton'] }));
  return d;
};
const run = (root: string, ...args: string[]) =>
  spawnSync(script, args, { env: { ...process.env, SIO_ROOT: root }, encoding: 'utf8' });

describe('new-adapter scaffold', () => {
  it('makes the folder, the files and the workspace entry', () => {
    const d = tmp();
    try {
      const r = run(d, 'lamp-post', 'toggle');
      expect(r.status).toBe(0);
      expect(JSON.parse(readFileSync(join(d, 'apps/lamp-post/package.json'), 'utf8')).name).toBe('@show-it-once/lamp-post');
      const src = readFileSync(join(d, 'apps/lamp-post/src/adapter.ts'), 'utf8');
      expect(src).toContain('class LampPostAdapter implements Adapter');
      expect(src).toContain("ACTION = 'toggle'");
      for (const m of ['record', 'check', 'run', 'stop']) expect(src).toContain(`async ${m}(`);
      expect(existsSync(join(d, 'apps/lamp-post/src/skill-format.test.ts'))).toBe(true);
      expect(JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')).workspaces).toEqual(['skeleton', 'apps/lamp-post']);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  it('refuses bad names and existing folders without changing anything', () => {
    const d = tmp();
    try {
      expect(run(d, '../evil').status).not.toBe(0);
      expect(run(d, 'Bad Name').status).not.toBe(0);
      expect(run(d, 'ok').status).toBe(0);
      const before = readFileSync(join(d, 'package.json'), 'utf8');
      expect(run(d, 'ok').status).not.toBe(0);
      expect(readFileSync(join(d, 'package.json'), 'utf8')).toBe(before);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  it('removes the folder it made when a later step fails', () => {
    const d = tmp();
    try {
      writeFileSync(join(d, 'package.json'), '{ not json');
      const r = run(d, 'half');
      expect(r.status).not.toBe(0);
      expect(existsSync(join(d, 'apps/half'))).toBe(false);
      expect(readFileSync(join(d, 'package.json'), 'utf8')).toBe('{ not json');
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
});

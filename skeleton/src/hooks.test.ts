import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(__dirname, '../..');
const hooksDir = join(root, '.kiro/hooks');
const TRIGGERS = ['PreToolUse', 'PostToolUse', 'PostFileSave', 'PreFileSave', 'UserPromptSubmit', 'Stop', 'SessionStart', 'SessionEnd'];

describe('Kiro hooks and the new-adapter steering', () => {
  it('there is no new-adapter hook; the steering file is manually included', () => {
    expect(existsSync(join(hooksDir, 'new-adapter.json'))).toBe(false);
    const md = readFileSync(join(root, '.kiro/steering/new-adapter.md'), 'utf8');
    expect(md).toMatch(/^---\ninclusion: manual\n---\n/);
    for (const part of ['new-adapter.sh', 'npm install', 'ADAPTER.md']) expect(md).toContain(part);
  });
  it('docs say to run /new-adapter in Kiro chat', () => {
    for (const f of ['README.md', 'skeleton/ADAPTER.md']) expect(readFileSync(join(root, f), 'utf8').toLowerCase()).toContain('run `/new-adapter` in kiro chat');
  });
  it('every hook file matches the v1 schema', () => {
    const files = readdirSync(hooksDir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBe(4);
    for (const f of files) {
      const j = JSON.parse(readFileSync(join(hooksDir, f), 'utf8'));
      expect(j.version, f).toBe('v1');
      expect(j.hooks.length, f).toBeGreaterThan(0);
      for (const h of j.hooks) {
        expect(typeof h.name, f).toBe('string');
        expect(TRIGGERS, f).toContain(h.trigger);
        expect(['command', 'agent'], f).toContain(h.action.type);
        expect(typeof (h.action.type === 'command' ? h.action.command : h.action.prompt), f).toBe('string');
      }
    }
  });
});

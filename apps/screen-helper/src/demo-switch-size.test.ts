import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/pages/pages.css'), 'utf8');
const rule = (sel: string) => css.match(new RegExp(`^${sel.replace(/[.]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm'))?.[1] ?? '';

describe('Demo page switches have a 44 px hit area', () => {
  it('each label is a full row at least 44 px tall', () => {
    const label = rule('.demo-switches label');
    expect(label).toMatch(/display: flex;/);
    expect(label).toMatch(/width: 100%/);
    expect(Number(label.match(/min-height: (\d+)px/)?.[1])).toBeGreaterThanOrEqual(44);
  });
  it('the switches stack so each label is its own row', () => {
    expect(rule('.demo-switches')).toMatch(/flex-direction: column/);
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.#\[\]"=:\-]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

describe('#sio-list focus target', () => {
  it('has a real area (at least 64 px tall) so the focus ring is not around nothing', () => {
    expect(rule('#sio-list')).toMatch(/min-height: 64px/);
  });
  it('keeps a visible focus ring', () => {
    expect(rule('#sio-list:focus-visible')).toMatch(/outline: 4px solid/);
  });
});

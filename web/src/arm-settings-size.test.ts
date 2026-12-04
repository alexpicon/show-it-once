import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.#\[\]"=]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

describe('arm page Settings controls are at least 44 by 44', () => {
  it('sliders have a tall hit area', () => {
    expect(rule('.settings-body input[type="range"]')).toMatch(/min-height: 48px/);
    expect(rule('.settings-body input[type="range"]')).toMatch(/width: 100%/);
  });
  it('the speech checkbox is 48 by 48 and its label is a full row', () => {
    expect(rule('.settings-body input[type="checkbox"]')).toMatch(/width: 48px; height: 48px/);
    expect(rule('.settings-body .sio-controls label')).toMatch(/min-height: 48px/);
  });
  it('the same sizes apply when the arm is not connected and the controls stay in the menu', () => {
    expect(rule('.arm-page .sio-controls input[type="range"]')).toMatch(/min-height: 48px/);
    expect(rule('.arm-page .sio-controls input[type="checkbox"]')).toMatch(/width: 48px; height: 48px/);
    expect(rule('.arm-page .sio-controls label')).toMatch(/min-height: 48px/);
  });
});

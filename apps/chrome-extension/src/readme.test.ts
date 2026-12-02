import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readme = readFileSync(resolve(process.cwd(), '../../README.md'), 'utf8');
describe('README', () => {
  it('has the 3 install steps and the 2 minute test', () => {
    const install = readme.slice(readme.indexOf('## Install the extension'), readme.indexOf('## Run it'));
    expect(install).toMatch(/chrome:\/\/extensions/);
    expect(install).toMatch(/Developer mode/);
    expect(install).toMatch(/Load unpacked/);
    expect(install).toMatch(/apps\/chrome-extension\/dist/);
    expect(install.slice(0, install.indexOf('How to test it')).match(/^[123]\. /gm)).toHaveLength(3);
    expect(install).toMatch(/How to test it/);
    expect(install).toMatch(/I can't find Join\./);
  });
  it('has the proof, presses and suggestion flow', () => {
    const test = readme.slice(readme.indexOf('How to test it'), readme.indexOf('## Run it'));
    for (const w of ['No answer', 'Saves about N presses each time', 'Rename', 'Check my jobs now', 'Fix it', 'Use Answer', "didn't finish", 'How "presses saved" is counted']) expect(test).toContain(w);
  });
  it('notes what is new in the libraries section', () => {
    const libs = readme.slice(readme.indexOf('## Libraries'));
    expect(libs).toMatch(/Chrome extension/);
    expect(libs).toMatch(/ntfy\.sh/);
  });
});

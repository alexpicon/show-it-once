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
  it('notes what is new in the libraries section', () => {
    const libs = readme.slice(readme.indexOf('## Libraries'));
    expect(libs).toMatch(/Chrome extension/);
    expect(libs).toMatch(/ntfy\.sh/);
  });
});

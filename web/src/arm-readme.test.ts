import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const readme = readFileSync('../apps/arm-helper/README.md', 'utf8');

describe('arm README: First real run', () => {
  it('has the steps in order', () => {
    const at = (t: string) => readme.indexOf(t);
    const order = ['## First real run', './find-ports.sh', 'cp arm.env.example arm.env', './start-arm.sh --check', '`./start-arm.sh` starts', 'Set up the camera', 'Teach with the leader', 'Run it at the pace you taught', 'STOP test first'];
    const pos = order.map(at);
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
  });
  it('keeps the honest line about the camera', () => {
    expect(readme).toContain("can't really see");
    expect(readme).toContain('not a safety system for people');
  });
  it('names files that exist and keeps real ports out of git', () => {
    for (const f of ['arm.env.example', 'start-arm.sh', 'find-ports.sh']) expect(existsSync(`../apps/arm-helper/${f}`)).toBe(true);
    expect(readFileSync('../.gitignore', 'utf8')).toMatch(/apps\/arm-helper\/arm\.env\n/);
    expect(readFileSync('../apps/arm-helper/arm.env.example', 'utf8')).not.toMatch(/\/dev\/cu\.usbmodem\w*\d{3,}/);
  });
});

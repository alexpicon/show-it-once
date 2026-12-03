import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let out = '';
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'sio-dist-'));
  execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { stdio: 'pipe' });
}, 120000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('static build', () => {
  it('produces index.html, assets and clips with relative paths', () => {
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toMatch(/src="\.\/assets\//);
    expect(existsSync(join(out, 'clips/press-clock.mp4'))).toBe(true);
  });
  it('has no external URLs and no keys', () => {
    const text = walk(out).filter((f) => /\.(html|js|css|json)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
    const urls = (text.match(/https?:\/\/[^\s"'`)<>]+/g) ?? []).filter((u) => !/^http:\/\/www\.w3\.org\//.test(u) && !u.startsWith('https://ntfy.sh/${')); // the arm page's opt-in helper alert (only when a topic is typed)
    expect(urls).toEqual([]);
    expect(text).not.toMatch(/AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|api[_-]?key\s*[:=]|BEGIN [A-Z ]*PRIVATE KEY/i);
  });
});

describe('accessibility rules in css and html', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  it('keeps a visible focus ring, reduced motion, and 44px+ targets', () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*4px/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).not.toMatch(/outline:\s*(none|0)/);
    expect(css).toMatch(/min-height:\s*48px/);
  });
  it('page has lang, a skip link, and a video with controls', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/class="skip"/);
    expect(html).toMatch(/<video[^>]*\scontrols/);
  });
});

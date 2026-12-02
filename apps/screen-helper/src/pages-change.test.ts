// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ScreenAdapter } from './adapter.js';
import { mountDemoPage } from './index.js';

const html = readFileSync(resolve(process.cwd(), 'src/pages/video-call.html'), 'utf8');
const css = readFileSync(resolve(process.cwd(), 'src/pages/pages.css'), 'utf8');
const body = html.replace(/[\s\S]*<body>/, '').replace(/<script[\s\S]*/, '');
const flip = (id: string, on = true) => { const c = document.getElementById(id) as HTMLInputElement; c.checked = on; c.dispatchEvent(new Event('change', { bubbles: true })); };
const join = { id: 's1', action: 'click', params: { role: 'button', name: 'Join' }, expect: {} };

beforeEach(() => { document.body.removeAttribute('data-redesign'); document.body.innerHTML = body; mountDemoPage(document); });

describe('the video call page that changes', () => {
  it('has two named switches, off by default', () => {
    for (const id of ['redesign', 'rename']) expect((document.getElementById(id) as HTMLInputElement).checked).toBe(false);
    const a = new ScreenAdapter(document);
    return Promise.all([a.check({ ...join, params: { role: 'checkbox', name: 'Redesign' } }), a.check({ ...join, params: { role: 'checkbox', name: 'Rename' } })])
      .then((r) => expect(r).toEqual([{ ok: true }, { ok: true }]));
  });
  it('Redesign moves the round controls (CSS) but keeps every name, so ours still passes', async () => {
    flip('redesign');
    expect(document.body.getAttribute('data-redesign')).toBe('true');
    expect(css).toMatch(/body\[data-redesign="true"\][^{]*\.controls\.rounds\s*\{[^}]*order: -1/);
    const a = new ScreenAdapter(document);
    for (const n of ['Call Mom', 'Join', 'Mute']) expect(await a.check({ ...join, params: { role: 'button', name: n } })).toEqual({ ok: true });
  });
  it('Rename turns Join into Answer, so ours fails with "I can\'t find Join."', async () => {
    flip('rename');
    const a = new ScreenAdapter(document);
    expect(await a.check(join)).toEqual({ ok: false, reason: "I can't find Join." });
    expect(await a.check({ ...join, params: { role: 'button', name: 'Answer' } })).toEqual({ ok: true });
    flip('rename', false);
    expect(await a.check(join)).toEqual({ ok: true });
  });
  it('Answer still does what Join did', async () => {
    flip('rename');
    document.querySelector<HTMLElement>('[data-timer]')!.click();
    expect(document.getElementById('status')!.textContent).toBe('Joined call with Mom.');
  });
});

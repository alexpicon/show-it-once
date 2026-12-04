// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ScreenAdapter } from './adapter.js';

const type = (el: HTMLInputElement, v: string) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };

describe('type steps', () => {
  it('records typing by role and name, with the url, and replays it', async () => {
    document.body.innerHTML = '<label for="q">Search</label><input id="q" type="search"><button>Go</button>';
    const say = vi.fn(); const a = new ScreenAdapter(document, say, { url: () => 'https://a.test/' });
    a.startTeaching();
    const q = document.querySelector<HTMLInputElement>('#q')!;
    q.click(); type(q, 'bake off');
    document.querySelector('button')!.click();
    const steps = await a.record();
    expect(steps.map((s) => [s.action, s.params])).toEqual([
      ['type', { role: 'searchbox', name: 'Search', text: 'bake off', key: 'q', url: 'https://a.test/' }],
      ['click', { role: 'button', name: 'Go', url: 'https://a.test/' }],
    ]);
    q.value = '';
    const seen: string[] = [];
    q.addEventListener('input', () => seen.push('input')); q.addEventListener('change', () => seen.push('change'));
    expect(await a.check(steps[0])).toEqual({ ok: true });
    await a.run(steps[0]);
    expect(q.value).toBe('bake off');
    expect(seen).toEqual(['input', 'change']);
  });
  it('never records passwords, card fields or one-time codes', async () => {
    document.body.innerHTML = '<input aria-label="Pass" type="password"><input aria-label="Card" autocomplete="cc-number"><input aria-label="Code" autocomplete="one-time-code"><input aria-label="Name">';
    const say = vi.fn(); const a = new ScreenAdapter(document, say);
    a.startTeaching();
    for (const el of Array.from(document.querySelectorAll<HTMLInputElement>('input')).slice(0, 3)) { el.click(); type(el, 'secret123'); }
    const steps = await a.record();
    expect(steps).toEqual([]);
    expect(JSON.stringify(steps)).not.toContain('secret123');
    expect(say).toHaveBeenCalledWith("I don't record passwords.");
  });
  it('fails plainly when the box is gone', async () => {
    document.body.innerHTML = '';
    const a = new ScreenAdapter(document);
    expect(await a.check({ id: 's1', action: 'type', params: { role: 'textbox', name: 'Search', text: 'x' }, expect: {} })).toEqual({ ok: false, reason: "I can't find Search." });
  });
});

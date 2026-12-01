// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ScreenAdapter } from './adapter.js';

describe('record', () => {
  it('stores role + name only', async () => {
    document.body.innerHTML = '<button id="x" class="c">Call Mom</button><a href="#">Join <b>now</b></a><span id="blank"></span><button id="u"></button>';
    const say = vi.fn(); const a = new ScreenAdapter(document, say);
    a.startTeaching();
    const q = (s: string) => document.querySelector<HTMLElement>(s)!;
    q('#x').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 55, clientY: 66 }));
    q('b').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    q('#u').click(); q('#blank').click();
    const steps = await a.record();
    expect(steps.map((s) => s.params)).toEqual([{ role: 'button', name: 'Call Mom' }, { role: 'link', name: 'Join now' }]);
    const text = JSON.stringify(steps);
    expect(text).not.toMatch(/55|66|"x"|"c"|#x|clientX|selector|\.c/);
    expect(steps.every((s) => s.action === 'click')).toBe(true);
    expect(say).toHaveBeenCalledWith("That has no name, I can't teach it.");
  });
  it('stops listening after record', async () => {
    document.body.innerHTML = '<button>A</button>'; const a = new ScreenAdapter(document);
    a.startTeaching(); await a.record(); document.querySelector('button')!.click();
    expect(await a.record()).toEqual([]);
  });
});

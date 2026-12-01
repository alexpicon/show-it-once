// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ScreenAdapter } from './adapter.js';

const step = { id: 's1', action: 'click', params: { role: 'button', name: 'Join' }, expect: {} };
describe('run/stop', () => {
  it('clicks and never moves focus (pedals must keep reaching the menu)', async () => {
    document.body.innerHTML = '<button>Join</button>';
    const b = document.querySelector('button')!; const on = vi.fn(); b.addEventListener('click', on);
    await new ScreenAdapter(document).run(step);
    expect(on).toHaveBeenCalledTimes(1); expect(document.activeElement).not.toBe(b);
  });
  it('throws a plain reason if element gone', async () => {
    document.body.innerHTML = '';
    await expect(new ScreenAdapter(document).run(step)).rejects.toThrow("I can't find Join.");
  });
  it('stop leaves page unchanged', async () => {
    document.body.innerHTML = '<button>Join</button>'; const before = document.body.innerHTML;
    await new ScreenAdapter(document).stop();
    expect(document.body.innerHTML).toBe(before);
  });
});

// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { ScreenAdapter } from './adapter.js';

const step = (name: string) => ({ id: 's1', action: 'click', params: { role: 'button', name }, expect: {} });
const mk = (h: string) => { document.body.innerHTML = h; return new ScreenAdapter(document); };

describe('check', () => {
  it('ok', async () => expect(await mk('<button>Join</button>').check(step('Join'))).toEqual({ ok: true }));
  it('missing', async () => expect(await mk('<button>Mute</button>').check(step('Join'))).toEqual({ ok: false, reason: "I can't find Join." }));
  it('duplicate', async () => expect(await mk('<button>Join</button><button>join</button>').check(step('Join')))
    .toEqual({ ok: false, reason: "I found more than one Join, so I won't guess." }));
  for (const h of ['<button disabled>Join</button>', '<button aria-disabled="true">Join</button>',
    '<button hidden>Join</button>', '<div aria-hidden="true"><button>Join</button></div>', '<button style="display:none">Join</button>'])
    it(`unusable: ${h}`, async () => expect(await mk(h).check(step('Join')))
      .toEqual({ ok: false, reason: "Join is there but I can't use it right now." }));
});

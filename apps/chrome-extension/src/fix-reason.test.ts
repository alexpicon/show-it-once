// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { makeSim } from './page-sim.js';

const A = 'https://shop.test/';
describe('the failure card shows the reason', () => {
  it('under the title, and as the dialog description', async () => {
    const sim = makeSim({ [A]: '<button>One</button>' }); (globalThis as any).chrome = sim.chrome;
    const t = await sim.open(A);
    await t.core!.handle({ type: 'choices', reason: "I can't find Join.", options: [{ id: 'retry', label: 'Try again' }, { id: 'tell', label: 'Tell my helper' }] });
    const root = t.doc.getElementById('sio-overlay')!.shadowRoot!;
    const card = root.querySelector('[role=dialog]')!;
    const title = root.querySelector('h2')!, reason = root.querySelector('.reason')!;
    expect(title.textContent).toBe('That step failed');
    expect(reason.textContent).toBe("I can't find Join.");
    expect(title.nextElementSibling).toBe(reason);
    expect(card.getAttribute('aria-describedby')).toBe(reason.id);
    expect(root.getElementById(reason.id)).toBe(reason);
    expect(sim.spoken.join(' ')).toContain("I can't find Join.");
  });
  it('lists without a reason have no description', async () => {
    const sim = makeSim({ [A]: '<button>One</button>' }); (globalThis as any).chrome = sim.chrome;
    const t = await sim.open(A);
    t.core!.overlay.show('Choose a job', [{ label: 'x', onPick() {} }]);
    expect(t.core!.overlay.host.shadowRoot!.querySelector('[role=dialog]')!.hasAttribute('aria-describedby')).toBe(false);
  });
});

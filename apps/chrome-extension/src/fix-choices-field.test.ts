// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createContent } from './content-core.js';
import { Speech } from '../../../skeleton/src/speech.js';

const key = (el: Element, k: string) => { const e = new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
async function page() {
  (globalThis as any).chrome = { storage: { local: { get: async () => ({}) }, onChanged: { addListener() {} } } };
  const doc = document.implementation.createHTMLDocument('');
  doc.body.innerHTML = '<input id="f" type="text">';
  const sent: any[] = [];
  const core = createContent({ doc, speech: new Speech({ speak() {}, cancel() {} } as any), url: () => 'https://a.test/', send: async (m) => { sent.push(m); return {}; } });
  await core.init();
  return { doc, core, sent, field: doc.getElementById('f')! };
}

describe('failure choices and a text field', () => {
  it('Space starts the scan and Escape is STOP even when focus is in a text box', async () => {
    const { core, sent, field } = await page();
    await core.handle({ type: 'choices', reason: "I can't find Join.", options: [{ id: 'retry', label: 'Try again' }, { id: 'tell', label: 'Tell my helper' }] });
    expect(core.overlay.scanning).toBe(false);
    expect(key(field, ' ').defaultPrevented).toBe(true);
    expect(core.overlay.scanning).toBe(true);
    expect(key(field, 'Escape').defaultPrevented).toBe(true);
    expect(sent.some((m) => m.type === 'stop')).toBe(true);
  });
  it('without the choices, a text box keeps its Space and Escape', async () => {
    const { core, field } = await page();
    await core.handle({ type: 'run-state', running: false });
    expect(key(field, ' ').defaultPrevented).toBe(false);
    expect(key(field, 'Escape').defaultPrevented).toBe(false);
  });
});

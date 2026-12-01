import { describe, it, expect, vi } from 'vitest';
import { bootSetup, $ } from './setup-helpers.js';

const space = (d: Document) => d.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));

describe('setup key in the demo iframe', () => {
  it('Space inside the iframe counts as a press', async () => {
    const b = bootSetup([0]);
    $('setup-open').click();
    await b.advance(1500);
    await b.advance(400);
    space(b.app.frame.pageDocument);
    await b.advance(0);
    expect(b.app.setup.delays).toEqual([400]);
  });
  it('still works after the page is reloaded', async () => {
    const b = bootSetup([0]);
    await b.app.frame.show('music');
    $('setup-open').click();
    await b.advance(1500);
    await b.advance(300);
    space(b.app.frame.pageDocument);
    await b.advance(0);
    expect(b.app.setup.delays).toEqual([300]);
  });
});

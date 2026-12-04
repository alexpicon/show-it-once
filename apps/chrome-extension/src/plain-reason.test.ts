import { describe, it, expect } from 'vitest';
import { plainReason } from './plain-reason.js';

const LOAD = "The page didn't load. Check the internet, then try again.";
describe('plainReason', () => {
  it('maps an error page or failed load', () => {
    for (const raw of ['Frame with ID 0 is showing error page', 'net::ERR_INTERNET_DISCONNECTED', 'The page did not finish loading.', 'Error: Failed to load']) expect(plainReason(raw)).toBe(LOAD);
  });
  it('maps a closed or missing tab', () => {
    for (const raw of ['No tab with id: 12.', 'The tab was closed.', 'Tabs cannot be edited right now (user may be dragging a tab).', 'Could not establish connection. Receiving end does not exist.']) expect(plainReason(raw)).toBe('The tab was closed.');
  });
  it('anything unknown is generic', () => {
    for (const raw of ['TypeError: x is undefined', '', 'Cannot read properties of null']) expect(plainReason(raw)).toBe('Something went wrong on the page.');
  });
  it('keeps our own plain sentences, and is idempotent', () => {
    for (const ok of ["I can't find Join.", 'I could not check this step in time.', 'This step took too long.', 'This step failed.', LOAD, 'The tab was closed.', 'Something went wrong on the page.']) {
      expect(plainReason(ok)).toBe(ok); expect(plainReason(plainReason(ok))).toBe(ok);
    }
  });
});

// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { Overlay } from './overlay.js';
import { mountPanel } from './panel.js';
import { makeFakeChrome } from './fake-chrome.js';

const speech = { speak() {}, cancel() {} };

describe('side panel', () => {
  it('has one real h1, before the section headings', () => {
    (globalThis as any).chrome = makeFakeChrome();
    document.body.innerHTML = '<main id="app"><h1>Loading</h1></main>'; mountPanel(document);
    const h1 = document.querySelectorAll('h1');
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toContain('Show It Once');
    const heads = Array.from(document.querySelectorAll('h1, h2'));
    expect(heads[0]).toBe(h1[0]);
    expect(heads.slice(1).every((h) => h.tagName === 'H2')).toBe(true);
  });
});

describe('overlay for screen readers', () => {
  function shown(autostart = false) {
    const picked: string[] = [];
    const o = new Overlay(document, { speech, dwellMs: 1000 });
    o.show('Choose a job', [{ label: 'Call Mom', onPick: () => picked.push('mom') }, { label: 'Music', onPick: () => picked.push('music') }], { autostart });
    return { o, root: o.host.shadowRoot!, picked };
  }
  it('has exactly one polite live region, and it survives a new list', () => {
    const { o, root } = shown();
    const live = root.querySelector('[aria-live]')!;
    expect(root.querySelectorAll('[aria-live]')).toHaveLength(1);
    expect(live.getAttribute('aria-live')).toBe('polite');
    o.show('That step failed', [{ label: 'Try again', onPick() {} }]);
    expect(o.host.shadowRoot!.querySelectorAll('[aria-live]')).toHaveLength(1);
    o.announce('Hello'); expect(o.host.shadowRoot!.querySelector('[aria-live]')!.textContent).toBe('Hello');
  });
  it('the lit job is the listbox active descendant, and the listbox can take focus', () => {
    const { o, root } = shown(true);
    const list = root.querySelector('[role=listbox]') as HTMLElement;
    expect(list.tabIndex).toBe(0);
    const active = list.getAttribute('aria-activedescendant')!;
    const opt = root.getElementById(active)!;
    expect(opt.getAttribute('role')).toBe('option');
    expect(opt.getAttribute('aria-selected')).toBe('true');
    expect(opt.textContent).toBe('Call Mom');
    expect(root.querySelectorAll('[aria-selected=true]')).toHaveLength(1);
    expect(root.activeElement).toBe(list);
    expect(root.querySelector('[aria-live]')!.textContent).toBe('Call Mom, item 1 of 2');
    o.hide();
  });
  it('no active descendant is left behind when the scan stops', () => {
    const { o, root } = shown(true);
    o.stopPress();
    expect((root.querySelector('[role=listbox]') as HTMLElement).hasAttribute('aria-activedescendant')).toBe(false);
  });
});

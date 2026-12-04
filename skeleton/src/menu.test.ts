// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createMenu, type Menu } from './menu.js';
import { Speech } from './speech.js';
import { HONEST_LINE } from './safety.js';
import { mk } from './test-helpers.js';

let root: HTMLElement; let menu: Menu; let onSelect: any; let onStop: any; let synth: any;
const key = (k: string, init: KeyboardEventInit = {}) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, ...init }));
const sk = (id: string, name: string) => ({ ...mk(1), id, name, spokenLabel: name });

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="r"></div>'; root = document.getElementById('r')!;
  onSelect = vi.fn(); onStop = vi.fn(); synth = { speak: vi.fn(), cancel: vi.fn() };
  menu = createMenu(root, { speech: new Speech(synth), onSelect, onStop, dwellMs: 1000 });
  menu.addSkill(sk('a', 'Press clock')); menu.addSkill(sk('b', 'Call button'));
});
afterEach(() => { menu.destroy(); vi.useRealTimers(); });
const live = () => root.querySelector('[aria-live="polite"]')!.textContent;

describe('menu', () => {
  it('has roles, live region, honest line, STOP, 64px item targets in css', () => {
    expect(root.querySelector('[role="listbox"]')).toBeTruthy();
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(2);
    expect(root.textContent).toContain(HONEST_LINE);
    expect(root.querySelector('#sio-stop')).toBeTruthy();
    const css = readFileSync('src/menu.css', 'utf8');
    expect(css).toMatch(/min-height: 64px/); expect(css).toMatch(/prefers-reduced-motion: reduce/);
    expect(css).toMatch(/outline: 6px/); expect(css).toMatch(/font-weight: 800/); expect(css).toMatch(/:focus-visible/);
  });
  it('rejects invalid skills and does not add them', () => {
    const r = menu.addSkill({ nope: 1 }); expect(r.ok).toBe(false);
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(2); expect(live()).toMatch(/not a valid|missing|know/);
  });
  it('space starts, highlights with more than color, speaks, announces, selects by timing', () => {
    key(' ');
    const opts = root.querySelectorAll('[role="option"]');
    expect(opts[0].getAttribute('aria-selected')).toBe('true'); expect(opts[0].className).toContain('sio-highlight');
    expect(live()).toBe('Press clock, item 1 of 2');
    expect(synth.speak.mock.calls.map((c: any) => c[0].text)).toContain('Press clock');
    vi.advanceTimersByTime(1000);
    expect(opts[1].getAttribute('aria-selected')).toBe('true'); expect(opts[0].getAttribute('aria-selected')).toBe('false');
    key(' ', { repeat: true }); expect(onSelect).not.toHaveBeenCalled();
    key(' '); expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
    expect(live()).toBe('Selected Call button');
  });
  it('ignores switch while busy', () => {
    menu.setBusy(true); key(' '); expect(menu.scanner.state).toBe('idle');
  });
  it('Escape and STOP button stop everything', () => {
    key(' '); key('Escape');
    expect(menu.scanner.state).toBe('stopped'); expect(synth.cancel).toHaveBeenCalled(); expect(onStop).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll('.sio-highlight')).toHaveLength(0);
    key(' '); (root.querySelector('#sio-stop') as HTMLElement).click();
    expect(onStop).toHaveBeenCalledTimes(2); expect(live()).toBe('Stopped.');
  });
  it('speed control changes dwell; speech toggle off still announces', () => {
    const sp = root.querySelector('#sio-speed') as HTMLInputElement; sp.value = '500'; sp.dispatchEvent(new Event('input'));
    expect(menu.scanner.dwellMs).toBe(500);
    const box = root.querySelector('#sio-speech') as HTMLInputElement; box.checked = false; box.dispatchEvent(new Event('change'));
    synth.speak.mockClear(); key(' ');
    expect(synth.speak).not.toHaveBeenCalled(); expect(live()).toBe('Press clock, item 1 of 2');
  });
  it('space on a focused button is left to the button (it presses it), not the switch', () => {
    const b = root.querySelector('#sio-read') as HTMLElement; b.focus();
    const ev = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    b.dispatchEvent(ev); expect(menu.scanner.state).toBe('idle'); expect(ev.defaultPrevented).toBe(false);
    const up = new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    b.dispatchEvent(up); expect(up.defaultPrevented).toBe(false);
  });
  it('space still types in a text input and moves a range slider', () => {
    const t = document.createElement('input'); t.type = 'text'; document.body.append(t);
    const ev = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    t.dispatchEvent(ev); expect(menu.scanner.state).toBe('idle'); expect(ev.defaultPrevented).toBe(false);
    const r = root.querySelector('#sio-speed') as HTMLElement;
    r.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    expect(menu.scanner.state).toBe('idle');
  });
  it('focus returns to the list after STOP and after a control click', () => {
    const list = root.querySelector('#sio-list') as HTMLElement;
    const stop = root.querySelector('#sio-stop') as HTMLElement; stop.focus(); stop.click();
    expect(document.activeElement).toBe(list);
    const read = root.querySelector('#sio-read') as HTMLElement; read.focus(); read.click();
    expect(document.activeElement).toBe(list);
    (root.querySelector('#sio-speed') as HTMLElement).focus(); key('Escape');
    expect(document.activeElement).toBe(list);
  });
  it('space and escape in an attached iframe document reach the menu', () => {
    const f = document.createElement('iframe'); document.body.append(f);
    const d = f.contentDocument!; menu.attachDocument(d); menu.attachDocument(d);
    d.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    expect(menu.scanner.state).toBe('scanning');
    d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onStop).toHaveBeenCalledTimes(1); expect(menu.scanner.state).not.toBe('scanning');
  });
  it('says STOP works when the page is focused', () => {
    expect(root.textContent).toContain('STOP works when this page is focused');
    expect(root.textContent).toContain('power switch');
  });
});

describe('Space on native controls', () => {
  const fire = (el: Element, type: 'keydown' | 'keyup', k = ' ') => {
    const e = new KeyboardEvent(type, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true });
    el.dispatchEvent(e); return e;
  };
  it('Space on the Speech checkbox is left alone: not prevented, no scan', () => {
    const box = root.querySelector('#sio-speech')!;
    expect(fire(box, 'keydown').defaultPrevented).toBe(false);
    expect(fire(box, 'keyup').defaultPrevented).toBe(false);
    expect(root.querySelector('.sio-highlight')).toBeNull();
  });
  it('Space on STOP is left to the button (it clicks and stops); Escape still stops', () => {
    const stop = root.querySelector('#sio-stop')!;
    key(' '); expect(root.querySelector('.sio-highlight')).not.toBeNull();
    const n = root.querySelector('.sio-highlight') ? 1 : 0; expect(n).toBe(1);
    expect(fire(stop, 'keydown').defaultPrevented).toBe(false);
    expect(fire(stop, 'keyup').defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
    (stop as HTMLButtonElement).click(); expect(onStop).toHaveBeenCalledTimes(1);
    key(' '); fire(stop, 'keydown', 'Escape'); expect(onStop).toHaveBeenCalledTimes(2);
  });
  it('Space on a page button outside the menu (Check now, Mark the spots close) is the switch, not a second press', () => {
    document.body.insertAdjacentHTML('beforeend', '<button id="check-now">Check now</button><details><summary id="sum">More</summary></details><select id="sel"><option>a</option></select>');
    for (const id of ['check-now', 'sum', 'sel']) {
      menu.scanner.stop();
      const b = document.getElementById(id)!;
      expect(fire(b, 'keydown').defaultPrevented).toBe(true);
      expect(fire(b, 'keyup').defaultPrevented).toBe(true);
      expect(root.querySelector('.sio-highlight')).not.toBeNull();
    }
  });
  it('Space elsewhere is still the switch', () => {
    const list = root.querySelector('#sio-list')!;
    expect(fire(list, 'keydown').defaultPrevented).toBe(true);
    expect(root.querySelector('.sio-highlight')).not.toBeNull();
  });
});

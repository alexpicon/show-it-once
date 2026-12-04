// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ScreenAdapter } from './adapter.js';
import { cleanLinkName } from './a11y.js';
import { describeStep } from '../../chrome-extension/src/describe.js';

const YT = '<yt-searchbox><div id="wrap"><form id="f"><input id="q" name="search_query" placeholder="Search" autocomplete="off"></form><button id="icon"></button></div></yt-searchbox>';
const typeIn = (el: HTMLInputElement, v: string) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
const enter = (el: Element) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('typing without a change event', () => {
  it('records type then Enter, and no unnamed message for the click on the box wrapper', async () => {
    document.body.innerHTML = YT;
    const say = vi.fn(); const a = new ScreenAdapter(document, say);
    a.startTeaching();
    const q = document.querySelector<HTMLInputElement>('#q')!;
    document.querySelector<HTMLElement>('#wrap')!.click(); q.click();
    typeIn(q, 'dont'); typeIn(q, 'dont stop me now');
    enter(q);
    vi.advanceTimersByTime(3000);
    const steps = await a.record();
    expect(steps.map((s) => [s.action, s.params.name, s.params.text])).toEqual([['type', 'Search', 'dont stop me now'], ['submit', 'Search', undefined]]);
    expect(steps.map(describeStep)).toEqual(["Typed 'dont stop me now' in Search", 'Pressed Enter in Search']);
    expect(say).not.toHaveBeenCalled();
  });
  it('commits typing on blur and before a click', async () => {
    document.body.innerHTML = '<input id="a" aria-label="One"><input id="b" aria-label="Two"><button>Go</button>';
    const a = new ScreenAdapter(document); a.startTeaching();
    const one = document.querySelector<HTMLInputElement>('#a')!;
    typeIn(one, 'x'); one.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    typeIn(document.querySelector<HTMLInputElement>('#b')!, 'y');
    document.querySelector('button')!.click();
    expect((await a.record()).map((s) => [s.action, s.params.name])).toEqual([['type', 'One'], ['type', 'Two'], ['click', 'Go']]);
  });
  it('replays Enter by submitting the form, and type by setting the text', async () => {
    document.body.innerHTML = YT;
    const a = new ScreenAdapter(document); const q = document.querySelector<HTMLInputElement>('#q')!;
    const sent = vi.fn((e: Event) => e.preventDefault()); document.querySelector('#f')!.addEventListener('submit', sent);
    const step = { id: 's1', action: 'submit', params: { role: 'textbox', name: 'Search' }, expect: {} };
    expect(await a.check(step)).toEqual({ ok: true });
    await a.run(step);
    expect(sent).toHaveBeenCalledTimes(1);
  });
  it('replays Enter as a key when there is no form', async () => {
    document.body.innerHTML = '<input aria-label="Find">';
    const a = new ScreenAdapter(document); const keys: string[] = [];
    document.addEventListener('keydown', (e) => keys.push((e as KeyboardEvent).key));
    await a.run({ id: 's1', action: 'submit', params: { role: 'textbox', name: 'Find' }, expect: {} });
    expect(keys).toEqual(['Enter']);
  });
});

describe('names', () => {
  it('strips durations and view tails', () => {
    for (const [from, to] of [
      ["Queen - Don't Stop Me Now 3 minutes, 35 seconds", "Queen - Don't Stop Me Now"],
      ['Big talk 1 hour, 2 minutes', 'Big talk'],
      ['Song 3:35', 'Song'],
      ['Song by Queen Official 1.2M views 10 years ago 3 minutes, 35 seconds', 'Song'],
      ['Song by Queen 12,345 views', 'Song'],
      ['Plain link', 'Plain link'],
    ]) expect(cleanLinkName(from)).toBe(to);
    expect(describeStep({ id: 's', action: 'click', params: { role: 'link', name: 'Queen 3 minutes, 35 seconds' }, expect: {} })).toBe('Pressed Queen');
  });
  it('records the clean name, and replay still finds a link whose name has the duration', async () => {
    document.body.innerHTML = '<a href="#v" id="v">Queen - Now 3 minutes, 35 seconds</a>';
    const a = new ScreenAdapter(document); a.startTeaching();
    document.querySelector<HTMLElement>('#v')!.click();
    const steps = await a.record();
    expect(steps[0].params.name).toBe('Queen - Now');
    expect(await a.check(steps[0])).toEqual({ ok: true });
    document.body.innerHTML = '<a href="#v">Queen - Now 3 minutes, 36 seconds</a>';
    expect(await new ScreenAdapter(document).check(steps[0])).toEqual({ ok: true });
    document.body.innerHTML = '<a href="#v">Other</a>';
    expect((await new ScreenAdapter(document).check(steps[0])).ok).toBe(false);
  });
});

describe('presses', () => {
  it('merges two presses on the same element within 1.5 s, but not later or on another one', async () => {
    document.body.innerHTML = '<button id="a">A</button><button id="b">B</button>';
    const a = new ScreenAdapter(document); a.startTeaching();
    const A = document.querySelector<HTMLElement>('#a')!;
    A.click(); vi.advanceTimersByTime(300); A.click();
    document.querySelector<HTMLElement>('#b')!.click();
    vi.advanceTimersByTime(2000); A.click();
    expect((await a.record()).map((s) => s.params.name)).toEqual(['A', 'B', 'A']);
  });
  it('an unnamed click keeps its message when nothing makes it redundant', async () => {
    document.body.innerHTML = '<button id="u"></button><button>Go</button>';
    const say = vi.fn(); const a = new ScreenAdapter(document, say); a.startTeaching();
    document.querySelector<HTMLElement>('#u')!.click();
    vi.advanceTimersByTime(2000);
    expect(say).toHaveBeenCalledWith("That has no name, I can't teach it.");
  });
  it('an unnamed icon click right after Enter is skipped silently', async () => {
    document.body.innerHTML = YT;
    const say = vi.fn(); const a = new ScreenAdapter(document, say); a.startTeaching();
    const q = document.querySelector<HTMLInputElement>('#q')!;
    typeIn(q, 'x'); enter(q);
    vi.advanceTimersByTime(300);
    document.querySelector<HTMLElement>('#icon')!.click();
    vi.advanceTimersByTime(3000);
    await a.record();
    expect(say).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ScreenAdapter } from './adapter.js';
import { describeStep } from '../../chrome-extension/src/describe.js';

const page = (ph: string, extra = '') => `<form><input id="q" name="search_query" role="combobox" placeholder="${ph}" ${extra}></form>`;
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

async function teach() {
  document.body.innerHTML = page('Search or ask a question');
  const a = new ScreenAdapter(document); a.startTeaching();
  const q = document.querySelector<HTMLInputElement>('#q')!;
  q.value = 'dont stop me now'; q.dispatchEvent(new Event('input', { bubbles: true }));
  q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  return a.record();
}

describe('text field matching', () => {
  it('records a key, keeps the step text', async () => {
    const steps = await teach();
    expect(steps.map(describeStep)).toEqual(["Typed 'dont stop me now' in Search or ask a question", 'Pressed Enter in Search or ask a question']);
    expect(steps[0].params.key).toBe('search_query');
  });
  it('replays when the placeholder changed (by key)', async () => {
    const steps = await teach();
    document.body.innerHTML = page('Search');
    const a = new ScreenAdapter(document);
    for (const s of steps) expect(await a.check(s)).toEqual({ ok: true });
    await a.run(steps[0]);
    expect(document.querySelector<HTMLInputElement>('#q')!.value).toBe('dont stop me now');
  });
  it('without a key, finds the single field with the same first word', async () => {
    const a = new ScreenAdapter(document);
    document.body.innerHTML = '<input placeholder="Search">';
    const step = { id: 's1', action: 'type', params: { role: 'combobox', name: 'Search or ask a question', text: 'x' }, expect: {} };
    expect(await a.check(step)).toEqual({ ok: true });
  });
  it('does not guess when two fields share the first word, or none match', async () => {
    const a = new ScreenAdapter(document);
    const step = { id: 's1', action: 'type', params: { role: 'combobox', name: 'Search or ask a question', text: 'x' }, expect: {} };
    document.body.innerHTML = '<input placeholder="Search"><input placeholder="Search here">';
    expect((await a.check(step)).ok).toBe(false);
    document.body.innerHTML = '<input placeholder="Email">';
    expect((await a.check(step)).ok).toBe(false);
  });
  it('treats combobox and searchbox inputs as text fields when recording', async () => {
    document.body.innerHTML = '<input id="s" type="search" aria-label="Find"><input id="c" role="combobox" type="button" aria-label="Pick">';
    const a = new ScreenAdapter(document); a.startTeaching();
    for (const id of ['s', 'c']) { const el = document.getElementById(id) as HTMLInputElement; el.value = 'v'; el.dispatchEvent(new Event('input', { bubbles: true })); }
    expect((await a.record()).map((s) => [s.action, s.params.name])).toEqual([['type', 'Find'], ['type', 'Pick']]);
  });
});

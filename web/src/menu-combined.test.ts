import { describe, it, expect, vi } from 'vitest';
import { boot, memStorage } from './test-utils.js';
import { loadTaught, saveTaught, removeTaught } from './store.js';
import type { Skill } from '../../skeleton/src/skill.js';

const $ = (id: string) => document.getElementById(id)!;
const items = () => [...$('sio-list').children].map((c) => c.getAttribute('aria-label')!);

describe('combined menu', () => {
  it('lists arm and screen skills, labeled by kind', () => {
    boot();
    const t = items();
    expect(t.filter((x) => x.endsWith('(arm recording)')).length).toBe(3);
    expect(t.filter((x) => x.endsWith('(screen)')).length).toBe(3);
  });
  it('taught skills persist across reloads, shipped ones cannot be removed', async () => {
    const storage = memStorage();
    const a = boot(1000, storage);
    $('teach-start').click();
    ([...(($('demo-iframe') as HTMLIFrameElement).contentDocument!.querySelectorAll('button'))].find((b) => b.textContent === 'Call Mom')!).click();
    ($('teach-name') as HTMLInputElement).value = 'Saved job';
    $('teach-save').click();
    await vi.waitFor(() => expect(loadTaught(storage).length).toBe(1));
    expect(a.app).toBeTruthy();
    boot(1000, storage);
    expect(items().some((x) => x === 'Saved job (screen)')).toBe(true);
    expect(removeTaught(storage, 'demo-call-mom')).toBe(false);
    const id = loadTaught(storage)[0].id;
    expect(removeTaught(storage, id)).toBe(true);
    expect(loadTaught(storage)).toEqual([]);
  });
  it('ignores corrupt stored data', () => {
    const s = memStorage();
    s.setItem('sio.skills.v1', '{nope');
    expect(loadTaught(s)).toEqual([]);
    s.setItem('sio.skills.v1', JSON.stringify([{ bad: true }]));
    expect(loadTaught(s)).toEqual([]);
    const ok: Skill = { version: 1, id: 'x', name: 'x', spokenLabel: 'x', kind: 'screen', steps: [] };
    saveTaught(s, ok);
    expect(loadTaught(s)).toEqual([ok]);
  });
});

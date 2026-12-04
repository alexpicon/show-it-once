import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { bootArm, click, fakeArm, flush, job } from './arm-test-kit.js';
import { makeThumb } from './arm-thumb.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const JPEG = 'data:image/jpeg;base64,/9j/AAAA';
const rows = () => [...document.querySelectorAll<HTMLElement>('#sio-list [data-skill-id]')];
const stored = (storage: Storage) => JSON.parse(storage.getItem('sio.arm.live.v1')!);

async function teachAndSave(thumb: (s: any) => Promise<string | null>) {
  const arm = fakeArm(); arm.savedBoxes = { start: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, drop: null };
  const kit = bootArm(arm, { thumb }); await flush();
  click('arm-teach'); await flush(); click('arm-teach'); await flush();
  (document.getElementById('arm-name') as HTMLInputElement).value = 'Wrap'; click('arm-save'); await flush();
  return { arm, ...kit };
}

describe('job thumbnails', () => {
  it('saves the thumbnail made from the picture taken before teaching, and shows it in the Jobs list', async () => {
    const seen: any[] = [];
    const { storage } = await teachAndSave(async (s) => { seen.push(s); return JPEG; });
    expect(seen[0].pic.data).toBe('AAAA');                       // the snapshot from before teaching
    expect(seen[0].marks.start).toEqual({ x: 0.1, y: 0.1, w: 0.2, h: 0.2 });
    expect(stored(storage)[0].thumb).toBe(JPEG);
    const img = rows()[0].querySelector<HTMLImageElement>('.thumb img')!;
    expect(img.src).toBe(JPEG); expect(img.alt).toBe('');
  });
  it('a missing thumbnail leaves the field out and shows a plain tile', async () => {
    const { storage } = await teachAndSave(async () => null);
    expect('thumb' in stored(storage)[0]).toBe(false);
    expect(rows()[0].querySelector('.thumb.plain')).not.toBeNull();
    expect(rows()[0].querySelector('.thumb img')).toBeNull();
  });
  it('a thumbnail of 20 KB or more is never stored', async () => {
    const { storage } = await teachAndSave(async () => `data:image/jpeg;base64,${'A'.repeat(20000)}`);
    expect('thumb' in stored(storage)[0]).toBe(false);
  });
  it('old jobs without a thumbnail show a plain tile, the ARM tag and no fix tag', async () => {
    bootArm(fakeArm(), { skills: [job()] }); await flush();
    const r = rows()[0];
    expect(r.querySelector('.thumb.plain')).not.toBeNull();
    expect(r.querySelector('.row-kind')!.textContent).toBe('ARM');
    expect(r.querySelector('.row-tag')!.textContent).toBe('');
  });
  it('shows "Needs a fix" and the reason when the job\'s check failed', async () => {
    const arm = fakeArm(); arm.readyAnswer = { ok: false, lines: ['x'], summary: "Not ready: The medicine bottle isn't on its spot.", jobs: [{ id: 'j1', ok: false, reason: "The medicine bottle isn't on its spot." }] };
    bootArm(arm, { skills: [job({ thumb: JPEG })] }); await flush();
    const r = rows()[0];
    expect(r.querySelector('.row-tag')!.textContent).toBe('Needs a fix');
    expect(r.querySelector('.row-sub')!.textContent).toBe("The medicine bottle isn't on its spot.");
    expect(r.querySelector<HTMLImageElement>('.thumb img')!.src).toBe(JPEG);
  });
  it('makeThumb gives nothing without a picture or a start box', async () => {
    expect(await makeThumb(document, null)).toBeNull();
    expect(await makeThumb(document, { pic: { mime: 'image/png', w: 4, h: 4, data: 'AAAA' }, marks: { start: null, drop: null } })).toBeNull();
  });
});

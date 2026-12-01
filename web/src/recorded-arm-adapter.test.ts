import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RecordedArmAdapter, type ArmRecording } from './recorded-arm-adapter.js';
import { ClipPlayer } from './clip-player.js';
import type { Step } from '../../skeleton/src/skill.js';

const step = (id: string): Step => ({ id, action: 'move', params: {}, expect: {} });
const rec: ArmRecording = {
  clip: 'clips/x.mp4',
  steps: [
    { stepId: 's1', check: { ok: true }, clipStart: 0, clipEnd: 2 },
    { stepId: 's2', check: { ok: false, reason: 'Not on its spot.' }, clipStart: 2, clipEnd: 4 },
  ],
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('RecordedArmAdapter', () => {
  it('reads check results from the log', async () => {
    const a = new RecordedArmAdapter(rec, { play: vi.fn(), cancel: vi.fn() });
    expect(await a.check(step('s1'))).toEqual({ ok: true });
    expect(await a.check(step('s2'))).toEqual({ ok: false, reason: 'Not on its spot.' });
    const missing = await a.check(step('s9'));
    expect(missing.ok).toBe(false);
  });
  it('run plays the matching segment', async () => {
    const play = vi.fn().mockResolvedValue(undefined);
    await new RecordedArmAdapter(rec, { play, cancel: vi.fn() }).run(step('s1'));
    expect(play).toHaveBeenCalledWith('clips/x.mp4', 0, 2);
  });
  it('record says plainly it cannot teach', async () => {
    await expect(new RecordedArmAdapter(rec, { play: vi.fn(), cancel: vi.fn() }).record()).rejects.toThrow(/recordings/);
  });
  it('stop cancels the clip and resolves the pending play', async () => {
    const video = { currentTime: 0, play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), src: '' };
    const player = new ClipPlayer(video);
    const a = new RecordedArmAdapter(rec, player);
    let done = false;
    const p = a.run(step('s1')).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toBe(false);
    await a.stop();
    await p;
    expect(done).toBe(true);
    expect(video.pause).toHaveBeenCalled();
  });
  it('player resolves after the segment length and seeks to the start', async () => {
    const video = { currentTime: 0, play: vi.fn(), pause: vi.fn(), src: '' };
    const player = new ClipPlayer(video);
    let done = false;
    player.play('a.mp4', 2, 4).then(() => { done = true; });
    expect(video.currentTime).toBe(2);
    await vi.advanceTimersByTimeAsync(1900);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
  });
});

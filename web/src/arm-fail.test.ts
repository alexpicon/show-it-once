import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { boot } from './test-utils.js';
import { ARM_SKILLS, ARM_LOGS } from './skills/demo-skills.js';
import { Engine } from '../../skeleton/src/engine.js';
import { RecordedArmAdapter } from './recorded-arm-adapter.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const clock = ARM_SKILLS.find((s) => s.id === 'demo-arm-press-clock')!;

describe('recorded failed check', () => {
  it('engine stops, speaks the reason, and does not run later steps', async () => {
    const play = vi.fn().mockResolvedValue(undefined);
    const cancel = vi.fn();
    const spoken: string[] = [];
    const out = await new Engine(new RecordedArmAdapter(ARM_LOGS[clock.id], { play, cancel }), { speak: (t) => spoken.push(t) }).run(clock);
    expect(out.status).toBe('failed');
    expect(spoken).toContain("The clock isn't on its spot.");
    expect(play).toHaveBeenCalledTimes(1);
    expect(play.mock.calls[0].slice(1)).toEqual([0, 2]);
    expect(out.log.map((l) => l.stepId)).toEqual(['s1', 's2']);
    expect(cancel).toHaveBeenCalled();
  });
  it('the site speaks and shows the reason, and the log lists the stop', async () => {
    const { app, spoken } = boot();
    const p = app.run(clock);
    await vi.advanceTimersByTimeAsync(2500);
    await p;
    expect(spoken).toContain("The clock isn't on its spot.");
    expect(document.getElementById('status')!.textContent).toBe("The clock isn't on its spot.");
    expect(document.getElementById('log')!.textContent).toMatch(/Failed, stopped.*The clock isn't on its spot./);
    expect(document.getElementById('log')!.textContent).toMatch(/Recording, not live/);
  });
});

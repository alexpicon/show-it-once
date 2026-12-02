import { it, expect } from 'vitest';
import { Speech } from './speech.js';

/** A fake engine: cancel() makes the old utterance fire onerror later, like real browsers do. */
function engine() {
  const queue: any[] = [];
  const synth = { speak: (u: any) => queue.push(u), cancel: () => {} };
  return { synth: synth as unknown as SpeechSynthesis, queue };
}
it('a late onerror from a cancelled utterance does not clear speaking for the new label', () => {
  (globalThis as any).SpeechSynthesisUtterance = class { constructor(public text: string) {} onend: any; onerror: any; rate = 1 };
  const { synth, queue } = engine();
  const s = new Speech(synth);
  const seen: boolean[] = [];
  s.onSpeaking = (on) => seen.push(on);
  s.speak('one');
  s.speak('two');
  queue[0].onerror({ error: 'interrupted' }); // arrives after the new label started
  expect(s.speaking).toBe(true);
  queue[1].onend();
  expect(s.speaking).toBe(false);
  expect(seen).toEqual([true, false]);
});
it('an old end after cancel() cannot flip a later utterance', () => {
  const { synth, queue } = engine();
  const s = new Speech(synth);
  s.speak('a');
  s.cancel();
  s.speak('b');
  queue[0].onend();
  expect(s.speaking).toBe(true);
  queue[1].onerror({});
  expect(s.speaking).toBe(false);
});

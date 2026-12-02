import { pressWord } from './presses.js';

/** On the job card. Nothing to say when the job is one press by hand too. */
export const savesLine = (n: number | undefined): string =>
  typeof n === 'number' && n > 1 ? `Saves about ${n} presses each time (1 press instead of ${n}).` : '';
/** On the overlay after a successful run. */
export const pressesLine = (n: number): string => `1 press. By hand: about ${pressWord(n)}.`;

/** Presses a one-switch user needs by hand. These are estimates ("about"), for step scanning. */

/** Row-column scanning QWERTY: 3 letter rows, then a row with space and the digits. */
export const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', ' 1234567890'] as const;

/** Presses for one character: row position + 1 to pick the row, column position + 1 to pick the key.
 *  Capitals count as their small letter. Any other character counts as the last key of the bottom row. */
export function charPresses(ch: string): number {
  const c = ch.toLowerCase();
  for (let r = 0; r < KEY_ROWS.length; r++) {
    const col = KEY_ROWS[r].indexOf(c);
    if (col >= 0 && c.length === 1) return r + 1 + 1 + (col + 1) + 1;
  }
  return KEY_ROWS.length + 1 + KEY_ROWS[KEY_ROWS.length - 1].length + 1;
}

export const typingPresses = (text: string): number => Array.from(text).reduce((n, ch) => n + charPresses(ch), 0);

/** A click: move focus to the target (its 1-based place in the focus order), plus 1 to select. */
export const clickPresses = (focusPosition: number): number => focusPosition + 1;

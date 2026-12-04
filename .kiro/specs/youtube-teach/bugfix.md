# Bugfix: teaching on youtube.com recorded the wrong steps (2026-12-04)

## Current behavior
Click search box, type "dont stop me now", Enter, click the Queen video, Done, Save recorded:
"That has no name, I can't teach it.", then "Pressed Queen - Don't Stop Me Now (Official Video Remastered 4K) 3 minutes, 35 seconds" twice. The typing and the Enter were never recorded.

## Expected behavior
1. "Typed 'dont stop me now' in Search", then "Pressed Enter in Search", then "Pressed Queen - Don't Stop Me Now (Official Video Remastered 4K)", once.
2. Link names lose a trailing duration and "by <channel> N views ..." tails. Replay still finds the link if the page's name has them.
3. Two presses on the same element within 1.5 s are one step.
4. An unnamed click is skipped silently when a type or Enter step makes it redundant. Otherwise the message stays.

## Root cause
- Typing: the recorder only listened for `change`. YouTube's `<input name="search_query">` (inside yt-searchbox) navigates on Enter before `change` fires. Enter was never listened for.
- The field had no `aria-label`; `nameOf` ignored placeholder and name attributes.
- Names: `nameOf` returns the whole link text, including the duration and view-count text.
- Double press: the click listener and the page's own re-dispatched click both record.
- Unnamed: a click on the wrapper around the box has no name and was spoken at once.

## Tests
`apps/screen-helper/src/youtube-teach.test.ts` (recorder, names, replay) and `apps/chrome-extension/src/youtube-teach.test.ts` (teach then replay on a YouTube-like page in page-sim).

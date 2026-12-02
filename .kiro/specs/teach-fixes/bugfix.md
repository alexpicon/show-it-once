# Teach fixes: bugfix spec

Found by trying the extension in a real Chrome. Each item: current behavior, expected behavior, what must not change.

1. **Teaching records nothing on a tab opened before the extension was installed or reloaded.**
   Current: `content.ts` throws if `window.__sioLoaded` is set, so a new copy after an extension reload stops and a dead old copy still owns the page; `teach-start` answers ok without the page confirming; clicks from another tab are dropped silently; a first click that is not recorded gives no hint.
   Expected:
   - 1a. A new copy takes over from a dead copy (its `chrome.runtime.id` is gone); the dead copy stops listening. A live copy is never doubled.
   - 1b. The page answers `teach-on` with `{ ok: true, recording: true }`; `teachStart` returns ok only after that. Otherwise it injects once more; if it still fails: "I can't record on this page. Reload the page and try again."
   - 1c. A step from a different tab tells the panel: "You're clicking in a different tab. Go back to the page you started on."
   - 1d. If the first click on a named control is not a step within 2 seconds, the panel says: "I didn't catch that. Reload the page and press Teach a job again."
   Unchanged: typing in a field, passwords and unnamed controls do not trigger 1d.
2. **Save clears the teaching before checking it.** Expected: a Save with no name or no steps keeps the teaching and says why. Only a real save or Cancel clears it.
3. **The failure card hides the reason.** Expected: the reason ("I can't find Join.") shows under the title and is the dialog's description (`aria-describedby`).
4. **The morning check cannot see the demo page change.** Current: Redesign and Rename change only the tab they were ticked in. Expected: they are saved in `localStorage`, applied on page load, and applied in every open copy on the `storage` event. With Rename ticked "Check my jobs now" shows "Broken since … · I can't find Join." and "Fix it"; unticked it shows "OK".

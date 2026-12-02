# Teach fixes: design

- **1a** `claimPage(win, isAlive)` in `takeover.ts`: `win.__sio = { alive, dispose }`. A live earlier copy returns false (stop). A dead one is disposed and replaced. `createContent` gets `dispose()` (removes key, click and storage listeners, hides the overlay). `content.ts` calls it first.
- **1b** `content-core` answers `teach-on` with `{ ok: true, recording: true }` after `startTeaching()`. `bg.teachStart` sends it, checks `recording === true`, injects `content.js` once, retries, then clears the teach and returns the reason.
- **1c** `step-recorded` from another tab: `tell({ type: 'note', text })` (the panel's polite status line).
- **1d** The teaching page sends `teach-click` for the first click on a named, non-secret, non-text control. The worker waits `catchMs` (2000) and, if the teaching still has no step, tells the panel with a `note`. Fix-it teaching ends the teach on its one step, so it never warns.
- **2** `teachEnd` validates name and steps first; `teach-off` and `setTeach(null)` only run on Cancel or a real save.
- **3** `Overlay.show` option `reason`: a paragraph under the title with an id, set as `aria-describedby` of the dialog.
- **4** `mountDemoPage(doc, { storage })` reads `sio-demo-redesign` / `sio-demo-rename` on load, writes on change, listens to the window `storage` event. `page-sim` gets an `onLoad` hook so a test can mount the page script in tabs the worker opens.

Accessibility: no visual change except the reason line (ink on white, 16px+). Live regions unchanged.

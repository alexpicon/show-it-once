# Extension: design

Workspace `apps/chrome-extension`, built by vite into `dist` (load unpacked). Reuses `skeleton/src` (Engine, Skill, Scanner, Speech, safety) and `apps/screen-helper/src` (a11y, Recorder, ScreenAdapter) by import.

- `background.ts` (service worker, `src/bg.ts` holds the logic): keeps the teaching session and job runs. A `TabAdapter` (the Adapter interface) opens or reuses the tab, waits for load, and asks the content script to `check` and `run`. The Engine owns check-before-step, timeouts and plain reasons. Page loads count in the check time, so the Engine gets a 20 s check timeout here.
- `content.ts` (+ `content-core.ts`): wraps `ScreenAdapter`, the recorder, the Overlay and the key handler. A fresh page asks the worker `hello` to learn if it is teaching or running.
- `overlay.ts`: Studio scanning menu in a shadow root. Used for the job list (switch mode) and for the three failure choices. Built on the skeleton `Scanner` and `Speech`.
- `sidepanel.html` + `panel.ts`: teach, save, jobs, switch mode toggle, checks list, settings.
- `storage.ts`: jobs (skill JSON strings via saveSkill/loadSkill) and settings in chrome.storage.local.
- `spot.ts`: the "replay by spot" adapter used only for the compare option.
- Messages are plain `{type, ...}` objects. Test fake: `src/fake-chrome.ts` (chrome API plus a page simulator that swaps jsdom documents on navigation).
- Recorder additions (screen-helper): `type` steps, sensitive-field refusal, optional url and spot per step. Defaults keep the old behaviour.
- Honest limits: no pages inside iframes or closed shadow roots; chrome:// pages are off limits.

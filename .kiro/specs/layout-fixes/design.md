# Layout fixes: design

1. `SwitchSetup.run` skips missed cues (no push to `delays`), counts them, and returns `scanMs: null` when fewer than 3 delays remain. app.ts says the retry sentence and leaves the scan time and storage alone.
2. `onStop` in app.ts also calls `setup.cancel()`.
3. app.ts keeps one `setupKey` handler and attaches it in `onPage` and to the first page document, like `menu.attachDocument`.
4. Setup start and each cue call `say()` (status plus menu live region). The `aria-hidden` cue text and beep stay.
5. `#clip-label` text becomes "Recording, not live. Placeholder clip."
6. styles.css gets `[hidden]{display:none !important}`.
7. `DemoFrame` gets an optional `beforeTeach()` hook returning a reason or null. app.ts tracks `running` from the start of `run()`; `run()` refuses while `frame.isTeaching`.
8. The skeleton menu gets an optional `onScan` callback called when scanning starts; app.ts sets the status text.

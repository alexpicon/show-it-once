# Studio: design

- **Tokens and fonts:** `web/src/styles.css` (CSS variables), fonts from `@fontsource/newsreader` and `@fontsource/hanken-grotesk` (latin subsets, imported in `main.ts`). Iframe pages get the same `@font-face` through URLs built with `new URL(..., import.meta.url)` in `demo-frame.ts`.
- **Skeleton Menu:** two optional hooks only: `renderItem(skill, el)` fills a row, `onHighlight(i, skill)` runs on each scan step. Menu also sets `--sio-dwell` on the list. Speech gets an optional `onSpeaking(bool)` callback.
- **`web/src/marks.ts`:** the eight SVG marks as strings plus `markFor(skill)`.
- **`web/src/rows.ts`:** `rowInfo(skill, runs)` returns sub line and kind tag; run counts in `sio.runs.v1`.
- **Skill format:** optional `taught: { by, at, seconds }`. `validateSkill` accepts it, old skills load unchanged.
- **`log-view.ts`:** timeline with `begin`, `pass`, `fail`; times from `Date.now()` in the app wrapper adapter that also updates the "STEP n OF m" label.
- **Clip card:** `#clip-card` with SVG silhouette and a play button; `#clip-view` still takes over the page area.
- **Status bar:** `#statusbar`, refreshed on speech toggle, scan time change and setup.
- **Helpers:** `details` panels for Teach a job and Scan speed (the menu controls move there), setup section stays a button plus section.

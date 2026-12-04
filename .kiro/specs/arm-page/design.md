# Design: live arm page

- **Top bar**: same markup in both HTML files: wordmark, `<nav aria-label="Pages">` with two links, `#topbar-stop`. CSS in `styles.css` (sticky, z-index 20). Dialog and hero sit at z-index below 20.
- **Layout**: `.arm-grid` two columns (`1.5fr 1fr`), `.arm-left` flex column; `@media (max-width: 900px)` one column. Fixed heights: hero 400 px, result slot 176 px, message lines `min-height` plus `overflow: hidden`.
- **Hero** (`arm-hero.ts`): `mountHero(doc, {picture, marks, busy})`. A frame with the picture's aspect ratio is centered in the hero, so box fractions land on the picture. Timer every 3000 ms; skips when `busy()`. `latest()` gives the last good `{pic, marks}`. `snap(ms)` takes one picture now (used before and after a run). Failure sets the dark "I can't see the camera." state.
- **Crops** (`arm-crop.ts`): `cropStyle(pic, box, size)` returns width, height, left, top in px for an `<img>` inside a clipped tile (cover). Pure, no canvas.
- **Result card** (`arm-card.ts`): `showDone` and `showFailed` take optional `shots {before, after}` tiles. Slot `#arm-slot` reserves the space.
- **Thumbnails** (`arm-thumb.ts`): canvas crop of the start spot taken before teaching, JPEG, quality lowered until under 20 KB. Built in the background when teaching stops; saved into `Skill.thumb` (validated: JPEG data URL, at most 20000 chars). Absent means plain tile.
- **Jobs rows**: `renderItem` builds thumb tile, name, sub line, `ARM` tag, `Needs a fix` tag.
- **Mark the spots**: the existing `cam-*` ids; `#cam-panel` becomes a `role="dialog"` panel under the top bar with a Close button; stage keeps the picture's aspect ratio.
- **Settings**: `<details>`; the menu's `.sio-controls` and the morning/topic inputs move into it.
- **Messages**: `#status` is a plain fixed-size line; the menu's `.sio-live` stays the one live region for page messages.

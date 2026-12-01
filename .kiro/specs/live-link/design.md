# Live link: design

## Layout (`web/`)
- `index.html`, `src/main.ts`, `src/styles.css`: Vite, plain DOM + TS.
- `src/skills/`: `arm-*.json` (skills in the shared format), `demo-skills.ts` (screen skills).
- `src/recorded-arm-adapter.ts`: `RecordedArmAdapter implements Adapter`. Reads a per-skill log `{stepId, check:{ok,reason?}, clipStart, clipEnd}`.
- `src/clip-player.ts`: wraps a `<video>` element, plays a segment then resolves, and cancels on `stop()`.
- `src/log-view.ts`: `aria-live` step and check log.
- `src/demo-frame.ts`: mounts a screen-helper page in an `<iframe>` (same origin), with a "hide a button" control.
- `public/clips/`: placeholder clips (short generated clips), and `public/clips/README.md` on how to swap in real ones.

## Decisions
- Same-origin iframe, so the screen adapter can use `contentDocument`.
- Placeholder clips are tiny, generated, and labeled on-screen. No third-party media.
- Arm skills use the real engine, so a recorded failed check exercises the same stop and speak path as live hardware.
- Skills persist in `localStorage`. Skill ids prefixed `demo-` ship with the site and are not deletable.
- No router. One page, two sections (menu + stage), logs under the stage.

## Tests (Vitest, jsdom)
- `recorded-arm-adapter.test.ts`: log-driven check results, stop cancels the clip.
- `skills.test.ts`: every shipped skill passes `validateSkill` (matches the format hook).
- `main.test.ts`: menu lists both kinds, Space selects, Escape stops, honest line present.
- `demo-frame.test.ts`: hide control causes the "I can't find" reason.
- `build.test.ts`: build output has no external URLs.

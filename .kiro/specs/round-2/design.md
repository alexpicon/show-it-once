# Round 2: design

- `skeleton/src/routing-adapter.ts`: `RoutingAdapter(adapters, owners)`. `owners` maps action to adapter name. Defaults: move, grip, press -> arm; click -> screen; alert -> chime (shipped arm skills use `press`). Unknown action or missing adapter: check fails with a spoken reason, run throws it. `stop()` uses `Promise.allSettled`, then rethrows if any failed so the Engine says it could not confirm the stop.
- `skill.ts`: `kind` accepts `mixed`. Skill-format property test covers it.
- `skeleton/src/calibration.ts`: `scanTimeFromDelays(delays, opts)`: slowest typical press (p90, nearest rank) plus a margin, never below the median plus margin, clamped to `MIN_DWELL_MS`/`MAX_DWELL_MS` exported from `scanner.ts`. Empty or bad input gives the default dwell.
- Web: `web/src/mixed.ts` builds the "Call for help" skill from the recorded call-button arm step and two screen clicks. `app.ts` builds a RoutingAdapter for `mixed`.
- Scaffold: `.kiro/hooks/scripts/new-adapter.sh <name>` plus `.kiro/hooks/new-adapter.json` (userTriggered).
- `apps/help-chime`: `ChimeAdapter(audio factory, speak)`, Web Audio oscillator. Tests use a fake audio context.

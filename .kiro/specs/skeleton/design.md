# Skeleton: design

Plain TypeScript, no UI framework. Pure logic is separated from DOM so it can be tested with fake timers.

## Modules (`skeleton/src/`)
- `skill.ts`: types, `validateSkill`, `saveSkill` / `loadSkill` (JSON string). Validation returns `{ok:true, skill}` or `{ok:false, reason}`.
- `adapter.ts`: `Adapter` interface and `CheckResult = {ok:true} | {ok:false, reason:string}`.
- `scanner.ts`: state machine `idle → scanning → selected | stopped`. Takes an injected clock (`setTimeout`-like) and `dwellMs`. Emits `highlight(index)`, `select(item)`, `stop`.
- `speech.ts`: wrapper over `speechSynthesis` with `enabled`, `rate`, `cancel()`. No-op when unavailable.
- `engine.ts`: `runSkill(skill, adapter, io)` loops check → run, logs, handles errors and timeouts with `Promise.race`.
- `safety.ts`: `MAX_SPEED`, `clampSpeed`, `HONEST_LINE`, step timeout constants. Only place safety constants live.
- `menu.ts` (DOM): renders a `role="listbox"` of `role="option"` items, an `aria-live="polite"` region, speed control, speech toggle, STOP button. Binds Space = switch, Escape = STOP.
- `menu.css`: high-contrast theme, 3px+ focus ring, outline + bold on highlight, `prefers-reduced-motion` rules.

## Key decisions
- Select-by-timing: a press selects whatever is highlighted at keydown. Key repeat is ignored, so holding does nothing extra.
- STOP is a separate path from the scanner. It sets an `AbortController`, calls `speech.cancel()` and `adapter.stop()` directly.
- Logs are plain arrays of `{stepId, check, at}` so the live link can show them.
- Skills are stored as JSON strings (localStorage in web, files in the arm service).

## Tests (Vitest + fast-check)
- `skill-format.test.ts`: round trip property, rejection of invalid input. This name matches the `check:adapters` hook.
- `scanner.test.ts`: fake timers, dwell property (highlight n at n×dwell), selection by timing, speed change.
- `engine.test.ts`: fake adapter, check fail stops and speaks reason, STOP mid-run, thrown errors, speed clamp.
- `menu.test.ts` (jsdom): roles, aria-live text, Space/Escape, no color-only highlight class.

# Skeleton: requirements

Package `skeleton/`. Owns the skill format, switch menu, scanner, speech, check/replay engine and safety rules. Both apps depend on it.

## 1. Skill format
- 1.1 The system shall store a skill as one JSON object: `version`, `id`, `name`, `spokenLabel`, `kind` (`arm` or `screen`), `steps[]`.
- 1.2 Each step shall have `id`, `action`, `params` and `expect` (what the adapter checks before running it).
- 1.3 When a skill is saved and loaded, the system shall return a deeply equal skill (round trip).
- 1.4 If a loaded skill is invalid or has an unknown `version`, then the system shall reject it with a plain-language reason and shall not add it to the menu.
- 1.5 When a skill is saved, the system shall add it to the menu with its `spokenLabel`.

## 2. Menu and scanning
- 2.1 While the menu is active, the scanner shall highlight one item at a time, in order, and loop.
- 2.2 When an item is highlighted, the system shall speak its label.
- 2.3 When the switch is pressed (space bar), the scanner shall select the currently highlighted item. Selection depends only on press timing, never on press duration.
- 2.4 The user shall be able to set scan speed; the scanner shall use the new dwell time from the next item on.
- 2.5 When STOP is pressed (Escape or second switch), the system shall stop scanning, run and speech, from any state, within one tick.
- 2.6 Where speech is turned off, the menu shall still scan and announce position and selection through an `aria-live` region.
- 2.7 Where `prefers-reduced-motion` is set, the highlight shall not animate.
- 2.8 The highlighted item shall differ by outline and weight, not color alone, with at least 64×64 px targets and AA contrast or better.

## 3. Check then replay
- 3.1 Before each step, the engine shall call `adapter.check(step)`.
- 3.2 If `check` returns a reason, then the engine shall not run the step, shall stop, and shall speak and display the reason.
- 3.3 If `check` returns ok, the engine shall call `adapter.run(step)`, then continue to the next step.
- 3.4 When all steps finish, the engine shall announce "Done" with the skill name.
- 3.5 The engine shall write a log entry (step id, check result, time) for every step.

## 4. Adapter interface
- 4.1 An adapter shall implement exactly `record()`, `check(step)`, `run(step)`, `stop()`.
- 4.2 The skeleton shall not depend on any adapter's internals.

## 5. Safety (owned by the skeleton)
- 5.1 STOP shall call `adapter.stop()` and cancel the run, even during `check` or `run`.
- 5.2 The engine shall run at most one skill at a time and ignore the switch while a run is active.
- 5.3 If `check`, `run` or `stop` throws or times out, then the engine shall stop and speak a plain-language reason. It shall never guess or retry.
- 5.4 The engine shall clamp any step `speed` param to `MAX_SPEED` before calling `run`.
- 5.5 The system shall show and speak the honest line: "It replays the exact move and can't really see. The object goes on its mark. Keep hands out of the reach. STOP is always live."

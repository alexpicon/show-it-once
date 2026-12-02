# Rehearsal: design

- `skeleton/src/skill.ts`: `Step.final?: boolean`, validated as boolean; `isFinal(step)`.
- `skeleton/src/engine.ts`: `Engine.rehearse(skill, { ping? })` returns `ok | broken | stopped | busy` with `stepIndex`, `stepId`, `reason`. Never calls `adapter.run` for final steps or arm actions. No speech. `ping` is the arm service check; without it arm steps are skipped.
- `tab-adapter.ts`: option `background` opens a new inactive tab and never reuses one; `open(step)` gets the page ready. `ScreenAdapter.check` also says a disabled control is turned off.
- `rehearsal.ts` (pure): next alarm time, "Checked today 7:00 · OK" text.
- `storage.ts`: `checks` map (job id to `{at, ok, reason, stepId, since}`), setting `rehearseAt`.
- `bg.ts`: `rehearseJob`, `rehearseAll`, alarm `sio-morning`, `tellHelper` with a custom message, `fix-start` (safe prefix, open page, teach one step, replace, re-rehearse), `broken-picked`.
- `content-core.ts` + `overlay.ts`: "Needs a fix" tag, blocked pick.
- `panel.ts`: final tick boxes while teaching, last-check line, "Check my jobs now", "Fix it", time setting.

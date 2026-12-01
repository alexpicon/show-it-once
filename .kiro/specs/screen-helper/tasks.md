# Screen helper: tasks

- [x] 1. `a11y.ts`: `roleOf`, `nameOf`, `findByRoleName`. Test: `a11y.test.ts`.
- [x] 2. `ScreenAdapter.check` with the three plain-language reasons. Test: `adapter-check.test.ts` (missing, duplicate, disabled, ok).
- [x] 3. `ScreenAdapter.run` and `stop` (click, focus, cancel). Test: `adapter-run.test.ts`.
- [x] 4. `recorder.ts` and `ScreenAdapter.record` (role + name only, skip unnamed). Test: `recorder.test.ts` (no coordinates or selectors in output).
- [x] 5. Video call page plus status line. Test: `pages.test.ts` (controls, roles, aria-live).
- [x] 6. Music and messages pages. Test: `pages.test.ts` (extended for both pages).
- [x] 7. Shared page styling: 44px targets, focus ring, contrast. Test: `pages-a11y.test.ts` (size and focus rules in CSS), plus a manual contrast check.
- [x] 8. End-to-end skill: "start a video call with mom" record, save, replay, missing-Join failure. Test: `e2e-skill.test.ts`.

# Rehearsal: tasks

- [x] 1. Safe steps and final steps. Test: `skeleton/src/skill-format.test.ts` (round trip with `final`, old skills load) and `apps/chrome-extension/src/final-steps.test.ts` (last step final by default, helper ticks).
- [x] 2. Rehearsal in the Engine and in the extension (background tab, closed after). Test: `skeleton/src/rehearse.test.ts` (a final step is never run, arm never moved) and `apps/chrome-extension/src/rehearse.test.ts`.
- [x] 3. Every morning: alarm, setting, "Check my jobs now", last-check line. Test: `apps/chrome-extension/src/morning.test.ts`.
- [x] 4. Tell the helper first: notification, ntfy, "Needs a fix" tag, blocked pick. Test: `apps/chrome-extension/src/tell-first.test.ts`.
- [x] 5. Fix one step. Test: `apps/chrome-extension/src/fix-step.test.ts` (other steps unchanged).
- [x] 6. Demo flow with the video call page and README. Test: `apps/chrome-extension/src/demo-flow.test.ts`.

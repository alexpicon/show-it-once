# Live link: tasks

- [x] 1. Vite page shell with the skeleton menu, honest line, Space/Escape. Test: `main.test.ts` (menu present, keys work).
- [x] 2. Shipped arm skills (3) in the shared format plus logs. Test: `skills.test.ts` (all validate, round trip).
- [x] 3. `RecordedArmAdapter` and `clip-player.ts`. Test: `recorded-arm-adapter.test.ts` (log-driven checks, stop cancels).
- [x] 4. Placeholder clips, log view, "recording" labels. Test: `log-view.test.ts` (aria-live, labels present).
- [x] 5. Recorded failed check on one arm skill. Test: `arm-fail.test.ts` (engine stops, reason spoken, later steps not run).
- [x] 6. Screen demo frame with teach/save/replay and the hide-button control. Test: `demo-frame.test.ts`.
- [x] 7. Combined menu (both kinds, labeled) and persistence. Test: `menu-combined.test.ts`.
- [x] 8. Accessibility pass and static build check. Test: `build.test.ts` (no external URLs, no keys) plus the accessibility checklist run manually.

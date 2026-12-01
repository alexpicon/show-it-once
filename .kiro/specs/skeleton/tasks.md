# Skeleton: tasks

- [x] 1. Skill types, `validateSkill`, `saveSkill`/`loadSkill`. Test: `skill-format.test.ts` (fast-check round trip, invalid input rejected with reason).
- [x] 2. `adapter.ts` interface plus a `FakeAdapter` test helper. Test: `adapter.test.ts` (fake satisfies the interface, records calls).
- [x] 3. `safety.ts` constants, `clampSpeed`. Test: `safety.test.ts` (property: output ≤ `MAX_SPEED`, never negative).
- [x] 4. `scanner.ts` with injected clock, adjustable dwell, select by timing. Test: `scanner.test.ts` (fast-check: highlight index at time t, selection equals highlighted item, speed change).
- [x] 5. `speech.ts` wrapper (toggle, rate, cancel, no-op fallback). Test: `speech.test.ts` (mock `speechSynthesis`).
- [x] 6. `engine.ts` check-then-replay with log, speaks failure reason. Test: `engine.test.ts` (check fail → run never called, reason spoken, log written).
- [x] 7. Engine safety: STOP anywhere, one run at a time, throw/timeout handling, speed clamp. Test: `engine-safety.test.ts`.
- [x] 8. `menu.ts` + `menu.css`: roles, aria-live, Space/Escape, speed + speech controls, honest line, reduced motion. Test: `menu.test.ts` (jsdom), plus the accessibility checklist run manually.

# Round 2 fixes: tasks

- [x] 1. Real-flow arm skills, no `press`. Test: `apps/arm-helper/tests/test_shipped_skills.py` (every shipped arm step passes validate_step) and `routing-adapter.test.ts` (press is unowned).
- [x] 2. Screen steps before the arm in "Call for help". Test: `web/src/mixed-job.test.ts` (hidden Join: the arm adapter gets no run call).
- [x] 3. Gentler, honest chime. Test: `apps/help-chime/src/adapter.test.ts` (waveform, gain cap, ramps, not-running check, STOP during resume).
- [x] 4. Chime job is not mixed. Test: `web/src/chime-job.test.ts` (kind is not `mixed`) and `skeleton/src/skill-format.test.ts`.
- [x] 5. Steering replaces the hook. Test: `skeleton/src/hooks.test.ts` (no new-adapter hook, steering is manual, other hooks match v1).
- [x] 6. Scaffold cleans up on failure. Test: `skeleton/src/scaffold.test.ts` (failed run leaves no folder).

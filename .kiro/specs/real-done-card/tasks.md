# Tasks

- [x] 1. Read the whole path Space → Done card (arm-live run, chip, quiet check, ArmAdapter asks, server run/grip/proof/picture/camera, arm-card). Findings in `bugfix.md`.
- [x] 2. Test-only fake: `--slow-camera S` and `--camera-fails FROM UNTIL` (fake only; refused without `--fake`). `SlowFakeCamera` in `camera.py`: slow, real-sized pictures, fails in a window, and the bottle moves when the fake arm gets there. Test: `apps/arm-helper/tests/test_slow_camera.py`.
- [x] 3. Full-path test against the real service in fake mode: `web/src/arm-real-done.test.ts` (random port, never 8765; marks in a temp file).
- [ ] 4. Reproduce the missing Done card. Not reproduced: slow camera (0.3, 1, 2 s) and failure windows over the run end, the after picture and proof all show Done.
- [ ] 5. Fix the root cause with a failing test first. Not done on purpose: no cause found, no guess-fix. Next: get the status line or service output from one real run (see "Still open" in `bugfix.md`).

# Tasks

- [x] 1. One-command start (`arm.env.example`, `start-arm.sh`, `find-ports.sh`, gitignore). Test: `tests/test_start_scripts.py` (missing env/port/python sentences, `--fake`, `git check-ignore`).
- [x] 2. "Is the arm OK?" (`ready`, `--check`, page button, morning check, Needs a fix). Test: `tests/test_ready.py` (no command_joints/hold, limits named, camera, start spot) and `web/src/arm-ready.test.ts`.
- [x] 3. Slow mode. Test: `web/src/arm-slow.test.ts` (a third of speed, never above caps, on by default, text) and `tests/test_speed_fraction.py` additions.
- [x] 4. Camera setup (picture command, marks file, panel, keyboard boxes, setup hint). Test: `tests/test_marks.py` and `web/src/arm-camera.test.ts`.
- [x] 5. Proof it worked (`after`, proof compare, done and failed cards, Try again). Test: `tests/test_proof.py`, `web/src/arm-proof.test.ts`, skill-format round trip.
- [x] 6. Presses: arm card says "1 press instead of asking someone", no number. Test: `web/src/arm-proof.test.ts` (no byHand).
- [x] 7. README "First real run". Test: `web/src/arm-readme.test.ts`.

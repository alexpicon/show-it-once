# Arm safety review

**Verdict: Needs work** (one finding, medium, easy to fix). The speed caps, STOP, checks and git hygiene all pass.

**Top finding:** `--tick` below 0.02 makes the real arm move faster than the caps (rule 1). Details under Rule 1.

**Range reviewed:** the last 80 commits touching `apps/arm-helper` or `web/src/arm-*` (`a2c185b` oldest, `f54e28b` newest, command from the brief). I read the diffs for `motion.py` and `server.py`, and the current `motion.py`, `server.py`, `arm.py`, `so101.py`, `ready.py`, `checks.py`, `start-arm.sh`, `arm.env.example`, `src/adapter.ts`, `web/src/arm-live.ts` and the tests that touch ports, `lerobot` or subprocesses.

**Method:** static review. I did not connect to port 8765, start or stop a service, open a serial port, or touch the arm. I also ran `.venv/bin/python -m pytest -q` in `apps/arm-helper` (fake arm only, ephemeral port 0). It gave 214 passed. That run is beyond "static only", so tell me if you didn't want it.

## Rule 1. Speed caps never raised; nothing else makes the arm faster

Cap values in `service/motion.py:11-16` match the steering file: JOINT_MAX_SPEED 120, GRIPPER_MAX_SPEED 100, FIRST_MOVE_SPEED 20, DEFAULT_SPEED 30, SLOW_SPEED = DEFAULT_SPEED / 3. `git log -p` on `motion.py` shows they changed only once, in `fb1cb27` on 2026-12-03 (30/30/8/10 to 120/100/20/30), which is the change Alex set. The caps are constants, with no setter. `clamp_speed` and `fraction_to_speed` both limit to 120.

**F1 (Needs work, medium). `--tick` shorter than 0.02 s speeds up the real arm.**
- `server.py:232` and `server.py:402` set `virtual = self.tick < TICK_S`. A virtual tick is counted as TICK_S (0.02 s) of motion, but the loops sleep only `self.tick`. See `server.py:257`, `server.py:388` (`_go`) and `server.py:420` (`_run_timed`).
- `main()` offers `--tick` (`server.py:534`) and passes it to the real service (`server.py:521`, `make_service(args.fake, args.tick, ...)`). Nothing rejects it when `--fake` is absent.
- With `--tick 0.001` on hardware, every move runs about 20 times faster than its cap, and the ramp and Try again run at 400 deg/s instead of 20.
- `start-arm.sh` does not pass `--tick` and refuses unknown flags, so this needs a hand-typed command. The risk is still real: the steering file says nothing else may make the arm faster.
- Suggested fix, for Alex to approve: in `main()`, reject `--tick < 0.02` unless `--fake` is set, or clamp it to at least `TICK_S` in `make_service` when not fake.

**F2 (Allowed by arm-safety.md, not a failure). Teaching direct copy.**
- `server.py:250`: once `arrived`, `follower = leader`, so the leader's pose goes straight to the follower with no `clamp_delta`. A fast hand on the leader can exceed 120 deg/s.
- The steering file says "the leader's pose goes straight to the follower each tick", chosen 2026-12-03.

**F3 (Needs Alex's confirmation, low). First move speeds up to 120 deg/s after 1.5 s.**
- `server.py:44` and `server.py:249`: if the follower has not come within 3 degrees of the leader after `FIRST_CHASE_AFTER` (1.5 s), the first move chases at JOINT_MAX_SPEED instead of FIRST_MOVE_SPEED (20), still through `clamp_delta`.
- Introduced in `2911215` (2026-12-03). The steering file describes a "ramped first move (FIRST_MOVE_SPEED, ends within 3 degrees of the leader)". It does not mention the speed-up. It stays under the 120 cap, so it is not a cap breach. It does mean the ramp is not 20 deg/s when the hand keeps moving.
- Not counted as a failure. If Alex wants the ramp strictly at 20, add a line to the steering file or remove the escalation.

**Allowed by arm-safety.md, noted:** there is no Slow mode on the page. `arm-live.ts:29-30` leaves `setSlow` optional and `web/src/arm-slow.test.ts` checks that the page never calls it. The service keeps `set_slow` with the default off (`server.py:86`).

## Rule 2. STOP reaches every place a move can happen

No findings.
- `server.py:104-105`: STOP is handled before the command queue, so it never waits behind another command.
- `halt()` (`server.py:196-211`) holds, cancels the run task, the sampler and in-flight commands, ends teaching, then holds again. There is no `await` between the first `_hold()` and the cancels.
- A dropped websocket also calls `halt()` (`server.py:112-115`).
- Slow runs: `_speed()` (`server.py:380`) only lowers the speed. Runs use the same `self.task`, so STOP cancels them. `web/src/arm-slow.test.ts` covers "STOP during a slow run".
- Try again: `arm-live.ts:312-320` adds a `back-to-start` step (speed 1/6, which is 20 deg/s) and runs it through the same `run()`. Escape calls `stopAll` (`arm-live.ts:117`, `arm-live.ts:137`). The card's Stop button calls it too. `web/src/arm-card-switch.test.ts:61` covers Escape from the card.
- New steps: `run_step` (`server.py:448`) has no separate move path. `_go`, `_run_timed` and the grip step all sit inside `self.task`.
- `adapter.stop()` (`src/adapter.ts:209-219`) sends `stop` at once and reconnects if the socket is down.

## Rule 3. Tests are fake-only

No findings.
- `tests/conftest.py` builds `Service(FakeArm(), FakeCamera())` on port 0.
- `tests/test_hw_import_guard.py` and `test_fake_arm.py:41` assert that fake mode imports no `serial`, `lerobot` or `cv2`.
- `test_check_connect.py` and the hardware-mode test in `test_hw_import_guard.py` put stub `lerobot` modules in `sys.modules`, and the second test skips if the real `lerobot` is importable. The ports in `test_check_details.py` (`/dev/ttyACM0`) and `test_start_scripts.py` (`/dev/cu.usbmodemNOPE`) are strings in mocked paths or fake sandbox folders. `start-arm.sh` runs in a temp copy and exits before it reaches Python.
- `test_ready.py:82` sends `ARM_MARKS_FILE` to a temp file. No test uses port 8765.

## Rule 4. Grip and mark checks stop the run

No findings.
- Grip check: `_missed` (`server.py:436-446`) waits for the gripper to settle, then calls `grip_check` (`checks.py:48`). On "I missed it." it holds, sends `check_result ok=False` and `stopped`. It runs after every closing move (`closing_ends`) and after a grip step with `close`. An exception in the check path ends in hold and stop (`server.py:479-484`).
- Mark check: `check_step_mark` (`checks.py:33`) returns a reason for an unreadable reference, a camera error, a size mismatch or a diff over 25. It never returns "ok" on error. The check runs on the page side before each step, and the service's `check` command answers `ok=False` with the reason.
- Design note, not a finding: `run_step` does not repeat the mark check itself. It relies on the skeleton, as the `server.py` header says.

## Rule 5. "Is the arm OK?" sends no motion

No findings. `ready.py` calls only `arm.read_joints()`, `arm.joint_ranges()` and `camera.snapshot`. It has no `command_joints`, `hold` or `follow`. `Service.ready` (`server.py:316`) and `--check` (`server.py:502-517`) use only `ready_report`. `So101Arm(check=True)` connects with `calibrate=False` and sends nothing (`so101.py:33-39`). Real `connect()` may switch the motors loose for a moment, which `start-arm.sh` and the steering README already say.

## Rule 6. Over-cap moves scale together with `clamp_delta`

No findings.
- `clamp_delta` (`motion.py:51-62`) scales the whole move by the smallest `cap/delta`. `_caps` limits each joint to its own cap times dt, whatever `max_step` is passed in.
- `ramp_to_start`, `_go`, `_run_timed` (`server.py:416`, `clamp_delta(pos, want, max_step)`) and the teaching first move all use it.
- The only path without it is the allowed direct copy (F2).

## Rule 7. Real ports and marks stay out of git

No findings. `.gitignore` lists `apps/arm-helper/arm.env` and `apps/arm-helper/arm-marks.json`. `git ls-files` shows only `arm.env.example`, which has placeholder ports (`/dev/cu.usbmodemFOLLOWER`). No commit in `git log --all` added either real file. A grep of tracked files finds no real `usbmodem` or `ttyACM` port. `tests/test_start_scripts.py:56-58` asserts the ignore rules.

## Next step for Alex

Approve F1's fix (reject `--tick` under 0.02 when not `--fake`). Then decide whether F3 (the first move speeding up to 120 deg/s after 1.5 s) needs a line in the steering file.

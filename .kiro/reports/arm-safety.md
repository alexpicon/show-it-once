# Arm safety review

Verdict: **Needs work** (2 medium findings, 3 low). No cap was raised and nothing touches a real arm.

## Range reviewed

- `git log -n 80 --format=%h -- apps/arm-helper 'web/src/arm-*'` returned 79 commits, `4f1391a` (oldest) to `97edc4d` (HEAD). I read the cap history of `motion.py` through those commits.
- I also read the current `service/*.py`, `src/adapter.ts`, `web/src/arm-live.ts`, `web/src/arm-slow.ts`, the start scripts, the tests, and `.gitignore`.
- Static review plus `pytest` with the fake arm only: 213 passed. The service was never started on port 8765 and no real arm was contacted. I did not run the web or TypeScript suites.

## 1. Speed caps never raised, nothing else faster

`motion.py:11-16` matches the rule: JOINT_MAX_SPEED 120, GRIPPER_MAX_SPEED 100, FIRST_MOVE_SPEED 20, DEFAULT_SPEED 30, SLOW_SPEED = DEFAULT_SPEED / 3. History: the caps went from 30/30/8/10 to 120/100/20/30 in `fb1cb27` on 2026-12-03, the date Alex set them. No later change.

**Finding 1 (medium).** `server.py:44` and `server.py:249`.
- During teaching, the first move to the leader runs at FIRST_MOVE_SPEED (20) for only 1.5 s. After that, `FIRST_CHASE_AFTER` raises it to JOINT_MAX_SPEED (120) until the follower is within 3 degrees of the leader.
- The steering file says the first move is ramped at FIRST_MOVE_SPEED. The README says the ramp goes at 20. "Nothing else may make the arm faster" applies.
- It is still limited by `clamp_delta`, and NOTES.md step 24 and `.kiro/specs/arm-motion/tasks.md` task 18 record it as a decision. The steering file does not mention it.
- Rule: caps, first move, "nothing else may make the arm faster". Ask Alex to confirm it, then add it to `arm-safety.md`, or remove it.

**Finding 2 (low).** `web/src/arm-slow.ts:6-8`.
- `DEFAULT_FRACTION = 10 / 30` is stale. The service now uses 30 / 120 = 0.25.
- This can only make a step slower, so it is not a speed-up. The comment and constant are wrong.
- Rule: SLOW_SPEED and DEFAULT_SPEED consistency.

Direct copy after the first move (`server.py:250`, `follower = leader`, no clamp) matches Alex's 2026-12-03 teleoperate choice. Not a finding.

## 2. STOP reaches every place a move can happen

No findings.
- `handler` (`server.py:104-105`) dispatches `stop` outside the order lock.
- `halt()` (`server.py:196-211`) holds position, cancels the run task and the sampler, and cancels queued commands.
- Slow runs use the same `run_step` task. "Try again" (`arm-live.ts:313-318`, `338`) goes through the same `run` path, and its Stop button calls `stopAll` (`arm-live.ts:345`).
- A dropped connection also halts (`server.py:114-118`).
- `R_STOP_FAILED` is sent if the hold fails.

## 3. Tests: no serial port, no lerobot, no real arm

No findings of substance.
- The fixture in `tests/conftest.py` uses `FakeArm`, `FakeCamera` and port 0.
- Tests that touch lerobot use stub modules (`test_so101_leader.py:41-46`, `test_check_connect.py:34-37`).
- `test_start_scripts.py` runs the scripts in a temp folder with fake ports.

**Finding 3 (low).** `tests/test_hw_import_guard.py:25-30`.
- `So101Arm()` runs `from lerobot...` (`so101.py:18`) before it checks `ARM_PORT`.
- If `sys.executable` is a venv with lerobot installed, the test imports the real lerobot. It stops at the missing port and opens nothing.
- The local `.venv` has no lerobot, so this does not happen today.
- Rule: tests never import `lerobot`. Stub `lerobot` in `sys.modules` for that subprocess.

## 4. Grip and mark checks stop instead of guessing

**Finding 4 (medium).** `service/ready.py:73-82`.
- If the saved start picture cannot be parsed, `Frame.from_json` raises, `r` is set to None, and the report says "The medicine bottle is on its spot."
- An unreadable reference is reported as a pass. `checks.py:38-40` handles the same case correctly with "I can't read what the medicine bottle should look like."
- Rule: never guess. Report a problem here too.

**Finding 5 (low).**
- `server.py:471`: a grip step `target` is only checked to be finite. It is not clamped to 0..100, unlike `server.py:463` and `399`.
- The move `path` joints are only checked to be finite (`server.py:364`).
- Speed is still capped, so this is a range issue, not a speed issue.

Otherwise the checks stop the run:
- `_missed` (`server.py:436-446`) holds position, sends "I missed it." and stops.
- `check_step_mark` returns a reason for a camera failure and for a size mismatch.
- A step with no `expect.mark` is not checked (`checks.py:35`). The "Try again" back-to-start step has `expect: {}` by design (`arm-live.ts:316`).
- Old 5-value paths have no closing-end detection (`server.py:455`). Their grip is checked only if they use a separate grip step.

## 5. "Is the arm OK?" never sends a motion command

No findings. `ready.py` only calls `read_joints`, `joint_ranges` and `camera.snapshot`. `run_check` (`server.py:502-517`) builds the arm with `leader=False, check=True` and reads only. `so101.py:33-39` connects with `calibrate=False` and no `command_joints` or `hold`.

## 6. Over-cap moves scaled together

No findings. `clamp_delta` (`motion.py:51-62`) uses one scale factor for all joints. Every motion path uses it: `_go`, `_run_timed` (`server.py:416`), `_sample` (`server.py:250`) and `ramp_to_start`.

## 7. Ports and marks stay out of git

No findings.
- `.gitignore:8-9` ignores `apps/arm-helper/arm.env` and `apps/arm-helper/arm-marks.json`.
- `git ls-files` shows only `arm.env.example` (placeholder ports).
- No real `usbmodem` or `ttyACM` ports are in tracked non-test files. Neither ignored file is present in the working tree.
- `git log --all --diff-filter=A` found neither file ever added.

# Arm safety review

Verdict: **2 findings** (one medium, one low). Two further items are marked "Allowed by arm-safety.md" and do not count as failures.

## Range reviewed

- No range was given. I used `git log -n 80 --format=%h -- apps/arm-helper 'web/src/arm-*'`: 80 commits, `9c8daed` (newest) back to `8dde323` (oldest). I read the full history of the cap lines in `service/motion.py` and the current files: `service/*.py`, `src/adapter.ts`, `web/src/arm-live.ts`, `web/src/arm-slow.ts`, `skeleton/src/safety.ts`, `start-arm.sh`, `find-ports.sh`, `.gitignore` and the tests.
- Static review, plus `pytest` from `apps/arm-helper` with the local `.venv`: 213 passed. The tests start their own fake service on a free port (`tests/conftest.py`).
- Port 8765 is held by a process I did not start (PID 8782). I only listed it with a read-only `lsof`. I did not connect to it, stop it, or start a service on it. I never opened a serial port or touched a real arm. I did not run the TypeScript or web suites.
- This replaces the previous version of this report.

## 1. Speed caps never raised, nothing else faster: No findings

- `service/motion.py:11-16`: JOINT_MAX_SPEED 120, GRIPPER_MAX_SPEED 100, FIRST_MOVE_SPEED 20, DEFAULT_SPEED 30, SLOW_SPEED = DEFAULT_SPEED / 3. All match the rule.
- History: 30 / 30 / 8 / 10 in `4f1391a`, then 120 / 100 / 20 / 30 in `fb1cb27` (2026-12-03, Alex's change). `SLOW_SPEED` was added in `83c353c` and never changed. No later commit touches them.
- `clamp_speed` and `fraction_to_speed` (`motion.py:24-38`) cap at JOINT_MAX_SPEED. A skill's `speed` must be in (0, 1], so a skill cannot raise the cap. There is no setter.
- `skeleton/src/safety.ts:15-18` mirrors the same four numbers. It is only used for timeouts.
- `server.py:398`: timed replay `max_step` is at most `JOINT_MAX_SPEED * TICK_S`. `server.py:452`: a missing speed uses DEFAULT_SPEED. `MAX_STEP` is JOINT_MAX_SPEED * TICK_S.
- `web/src/arm-slow.ts:7` still has `DEFAULT_FRACTION = 10 / 30` (the old numbers). Nothing in non-test code calls `slowSkill` or `loadSlow`, and the value can only make a job slower. It is dead code, not a safety issue.

**Allowed by arm-safety.md:** `service/server.py:250`, `Service._sample`. After arrival the follower copies the leader's pose directly (`follower = leader`). Steering lines 3 and 4 allow this.

**Allowed by arm-safety.md, one detail for Alex:** `server.py:44, 233, 249`. The first move runs at FIRST_MOVE_SPEED (20) for 1.5 s (`FIRST_CHASE_AFTER`, added in `2911215`). After that it chases at JOINT_MAX_SPEED (120) through `clamp_delta` until it is within 3 degrees of the leader. The steering text says the 120 chase starts after the ramped first move ends. Here the switch is by time, before arrival. The speed never goes above 120. If Alex meant 20 until arrival, line 249 is the one to change.

**Allowed by arm-safety.md:** no Slow mode on the page. The service keeps `set_slow`, default off (`server.py:86`). `ArmAdapter.setSlow` is only sent if something calls it, and nothing on the page does.

## 2. STOP reaches every place a move can happen: No findings

- `Service.handler` (`server.py:98-121`) sends `stop` straight to `dispatch`. It never waits in the command queue.
- `Service.halt` (`server.py:196-212`) holds the arm, cancels the run task, the teaching sampler and any pending command, then holds again. It sends `stop_failed` if holding fails. A dropped connection also calls `halt`.
- Slow runs, the first-move ramp and Try again all go through `_go` or `_run_timed` inside the `run_step` task, which STOP cancels. `_settle` and `_missed` also run inside that task.
- `record_start` waiting on the camera is a pending command, so STOP cancels it before teaching starts.
- `check`, `ready`, `picture`, `marks` and `proof` send no motion.
- Page side: `stopAll` (`web/src/arm-live.ts:117`) calls the engine and then `adapter.stop()`. It runs on the menu STOP, the top-bar STOP and the failed-job card's Stop (`:345`). Try again (`:313-318`, `:373`) is a normal `run` with a one-point move at speed 1/6 (20 deg/s), so STOP covers it.

## 3. Tests never open a serial port, import lerobot, or move a real arm: 1 finding

- No test, hook or script uses port 8765. All servers in tests bind port 0. `test_ready.py:81-84` runs `server.py --fake --check`, which binds no port and uses a temp marks file.
- `test_so101_leader.py:41-47` and `test_check_connect.py:34-38` put stub `lerobot` modules into `sys.modules` with `monkeypatch`. The ports are `/dev/fake-follower` and `/dev/fake-leader`. They do not import real lerobot.
- `test_hw_import_guard.py:11-21` and `test_server_fake.py:129-133` check that fake mode loads no `serial`, `lerobot`, `cv2`, `so101` or `hiwonder_camera`.
- `test_start_scripts.py:30-38` runs `start-arm.sh` in real mode in a temp folder, with a stub "python" and nonexistent ports, so it stops at the script's own checks.

**Finding 3a (low).** `tests/test_hw_import_guard.py:25-29`, rule: no test may import `lerobot`.
`test_hardware_mode_without_port_fails_before_touching_serial` calls the real `So101Arm()` with `ARM_PORT` unset. In `service/so101.py:18-19` the lerobot imports come before the port check at `:23`. The test's comment and name say it fails before touching serial, but the real `lerobot` import happens first. In the local `.venv` lerobot is not installed, so it only raises an ImportError. If pytest is run with the LeRobot python (the one in `arm.env`), this test imports real lerobot. It still opens no port, because it fails at the missing `ARM_PORT` check. Suggested fix, for you to decide: stub `lerobot` in this test like `test_so101_leader.py`, or move the `ARM_PORT` check above the import in `so101.py`.

**Low note.** `test_start_scripts.py:30-38` is safe only because the stub script and fake ports are used. Keep it that way.

## 4. Grip and mark checks stop a run instead of guessing: 1 finding

- Grip: `Service._missed` (`server.py:436-446`) runs after each closing move. If the claw is shut (`grip_check`, `checks.py:48-50`) it holds, sends `check_result ok=false` with "I missed it." and returns, so `run_step` ends without `done`. If the read itself fails, `run_step`'s `except` (`:479-483`) holds and stops.
- Mark: `check_step_mark` (`checks.py:33-45`) fails on an unreadable reference, a camera error, or a differing picture. The adapter turns a lost connection or an error message into `ok: false` (`adapter.ts:136-146`). A step with no `mark` has nothing to look at, which is by design.

**Finding 4a (medium).** `service/ready.py:76-78`, rule: the checks stop instead of guessing.
In `ready_report`, if the saved start-spot reference cannot be decoded, `except Exception: r = None` runs. The line "The medicine bottle is on its spot." (`:82`) is then reported, and `ok` stays true. The same case in the per-job branch (`:97-99`) correctly says "I can't read what the medicine bottle should look like." This only affects the "Is the arm OK?" report, which sends no motion, and the run's own `check` step still fails safely. It is still a guess in the report. Suggested fix, for you to decide: report the unreadable reference as a problem, like `:99`.

## 5. "Is the arm OK?" never sends a motion command: No findings

- `ready_report` (`service/ready.py:31-105`) calls `read_joints`, `joint_ranges`, `camera.snapshot` and `mark_check` only. It never calls `command_joints`, `follow` or `hold`.
- `Service.ready` (`server.py:316-318`) and `run_check` (`server.py:502`) call only that. `So101Arm` with `check=True` connects with `calibrate=False` and raises `CalibrationMismatch` if it does not match (`so101.py:33-39`). The README warns that the motors may go loose, which is not a move command.
- `tests/test_ready.py:75-78` asserts `commands == []` and `not held` after a `ready` over the socket.

## 6. Over-cap moves are scaled together with clamp_delta: No findings

- `clamp_delta` (`motion.py:50-60`) scales the whole move by the smallest factor, per-joint caps included (gripper 100 units/s).
- Every service path that sends a position goes through it: `ramp_to_start` and `_go` (`server.py:384-388`), `_run_timed` (`:416`), and the first move in `_sample` (`:250`).
- Only direct copy after arrival in `_sample` skips it. That is the allowed teaching chase listed in section 1.
- Dead code only: `MAX_RELATIVE_TARGET_DEG` and `MAX_RELATIVE_TARGET_GRIPPER` (`motion.py:20-21`) are no longer applied to the follower. This matches the steering text (no `max_relative_target`).

## 7. Real ports and marks stay out of git: No findings

- `.gitignore` lists `apps/arm-helper/arm.env` and `apps/arm-helper/arm-marks.json`. `git ls-files` shows only `arm.env.example`, which has placeholder ports (`/dev/cu.usbmodemFOLLOWER`). `git log --all --diff-filter=A` finds neither file in any commit.
- A search of the repo (excluding `node_modules`, `.venv`, `.git`) finds no other `/dev/cu.*` literal beyond the example file and the test stubs.
- `tests/test_start_scripts.py:55-59` asserts both files are git-ignored. `MARKS_FILE` can be overridden with `ARM_MARKS_FILE`, and tests use temp paths.

## Summary

| Rule | Result |
|---|---|
| 1 Speed caps | No findings (2 items Allowed by arm-safety.md) |
| 2 STOP everywhere | No findings |
| 3 Tests, no serial or lerobot | 1 low finding (3a) |
| 4 Checks stop, never guess | 1 medium finding (4a) |
| 5 "Is the arm OK?" no motion | No findings |
| 6 clamp_delta | No findings (teaching chase Allowed by arm-safety.md) |
| 7 Ports and marks out of git | No findings |

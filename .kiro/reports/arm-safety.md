# Arm safety review

**Verdict: Pass.** No failures. The one earlier finding (`--tick` speeding up the real arm) is fixed in `067988c`. Two items are listed as allowed or for Alex to confirm.

**Range reviewed:** the last 80 commits touching `apps/arm-helper` or `web/src/arm-*` (`093d48a` oldest, `067988c` newest), with the tree at `79dc993`. I read the current files, not only diffs. A previous review covered up to `f54e28b`. Since then `apps/arm-helper` changed only in `067988c` (`service/server.py:537-538`, `tests/test_tick_guard.py`). Everything else below is carried from that review and re-checked against the current tree.

**Method:** static review only. I did not run the service or the tests, open a port, or touch an arm. No code edited.

## Rule 1. Speed caps never raised; nothing else makes the arm faster

No findings.
- `service/motion.py:11-16`: JOINT_MAX_SPEED 120, GRIPPER_MAX_SPEED 100, FIRST_MOVE_SPEED 20, DEFAULT_SPEED 30, SLOW_SPEED = DEFAULT_SPEED / 3. They match the steering file. They changed only once, in `fb1cb27` on 2026-12-03, which is the change Alex set. They are constants with no setter. `clamp_speed` and `fraction_to_speed` limit to 120.
- **Fixed, was F1:** `--tick` below 0.02 made the loops count 0.02 s of motion per shorter sleep (`server.py:232`, `server.py:402`), so the real arm could run faster than the caps. `server.py:537-538` now exits with "--tick below 0.02 is only for --fake." when `--fake` is absent. It runs before `--check` and before `make_service`. `tests/test_tick_guard.py` covers real-arm rejection, `--check` rejection, fake keeping any tick, and the default tick on the real arm (all with `make_service` or `asyncio.run` mocked, so nothing connects).
- **Allowed by arm-safety.md (not a failure): teaching direct copy.** `server.py:250`: once `arrived`, the follower takes the leader's pose with no `clamp_delta`. The steering file says the leader's pose goes straight to the follower each tick, chosen 2026-12-03.
- **Allowed by arm-safety.md (not a failure): no Slow mode on the page.** `web/src/arm-live.ts:29-30` leaves `setSlow` optional. `web/src/arm-slow.test.ts` checks the page never calls it. The service keeps `set_slow`, default off (`server.py:86`).
- **For Alex to confirm (low, not counted): first move speeds up after 1.5 s.** `server.py:44` and `server.py:249`: if the follower has not come within 3 degrees of the leader after `FIRST_CHASE_AFTER` (1.5 s), the first move chases at JOINT_MAX_SPEED instead of FIRST_MOVE_SPEED, through `clamp_delta`. It stays under the 120 cap. The steering file describes a ramp at FIRST_MOVE_SPEED and does not mention the speed-up. Add a line to the steering file or remove the escalation.

## Rule 2. STOP reaches every place a move can happen

No findings.
- `server.py:104-105`: STOP is handled before the command queue.
- `halt()` (`server.py:196-211`) holds, cancels the run task, sampler and in-flight commands, ends teaching, then holds again. A dropped websocket also calls it (`server.py:112-115`).
- Slow runs and runs share `self.task`, so STOP cancels them. `web/src/arm-slow.test.ts` covers STOP during a slow run.
- Try again: `web/src/arm-live.ts:312-320` adds a `back-to-start` step at 20 deg/s through the same `run()`. Escape calls `stopAll` (`arm-live.ts:117`, `:137`). `web/src/arm-card-switch.test.ts:61` covers Escape from the card.
- New steps: `run_step` (`server.py:448`) has no separate move path. `_go`, `_run_timed` and the grip step all run inside `self.task`.
- `adapter.stop()` (`src/adapter.ts:209-219`) sends `stop` at once and reconnects if the socket is down.

## Rule 3. Tests are fake-only

No findings.
- `tests/conftest.py` builds `Service(FakeArm(), FakeCamera())` on port 0.
- `tests/test_hw_import_guard.py` and `tests/test_fake_arm.py:41` assert fake mode imports no `serial`, `lerobot` or `cv2`.
- `tests/test_check_connect.py` and the hardware test in `test_hw_import_guard.py` use stub `lerobot` modules, and skip if the real one is importable. `/dev/ttyACM0` (`test_check_details.py:7,13`) and `/dev/cu.usbmodemNOPE` (`test_start_scripts.py`) are strings in mocked paths or sandbox copies.
- The new `test_tick_guard.py` mocks `make_service` and `asyncio.run`. It opens no port and imports no `lerobot`.

## Rule 4. Grip and mark checks stop the run

No findings.
- Grip: `_missed` (`server.py:436-446`) waits for the gripper to settle, then calls `grip_check` (`checks.py:48`). On "I missed it." it holds and sends `check_result ok=False` and `stopped`. It runs after every closing move and after a closing grip step. An exception ends in hold and stop (`server.py:479-484`).
- Mark: `check_step_mark` (`checks.py:33`) returns a reason for an unreadable reference, a camera error, a size mismatch or a diff over 25. It never returns ok on error.
- Design note: `run_step` does not repeat the mark check. It relies on the skeleton, as the `server.py` header says.

## Rule 5. "Is the arm OK?" sends no motion

No findings. `service/ready.py` calls only `read_joints()`, `joint_ranges()` and `camera.snapshot`, with no `command_joints`, `hold` or `follow`. `Service.ready` and `--check` (`server.py:502-517`) use only `ready_report`. `So101Arm(check=True)` connects with `calibrate=False` (`so101.py:33-39`). The new tick guard also rejects a bad `--tick` in `--check` mode before it connects.

## Rule 6. Over-cap moves scale together with `clamp_delta`

No findings. `clamp_delta` (`motion.py:51-62`) scales the whole move by the smallest `cap/delta`. `ramp_to_start`, `_go`, `_run_timed` (`server.py:416`) and the teaching first move use it. The only path without it is the allowed direct copy.

## Rule 7. Real ports and marks stay out of git

No findings. `.gitignore` lists `apps/arm-helper/arm.env` and `apps/arm-helper/arm-marks.json`. `git ls-files` shows neither, only `arm.env.example` with placeholder ports. A grep of `service`, `tests`, `src` and `web/src` finds no real `usbmodem` or `ttyACM` port. `tests/test_start_scripts.py:56-58` asserts the ignore rules, and `web/src/arm-readme.test.ts:21` checks the example file.

## Next step for Alex

Decide on the 1.5 s first-move speed-up: keep it and add a line to `.kiro/steering/arm-safety.md`, or remove it.

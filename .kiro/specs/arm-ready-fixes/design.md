# Design

1. `safety.ts` gets `armStepTimeoutMs(step)`: `(path travel / speed) * 1.5 + 10 s`, plus the slow ramp to the first pose (assumed 180 degrees at the ramp speed, since the current pose is unknown). `Engine` uses it for arm steps with a path or a grip. `ArmAdapter.run` uses it unless `runTimeoutMs` is given.
2. `So101Arm.read_joints` while teaching returns the leader only. A new `ArmBase.follow(target)` (FakeArm records it; So101 sends the action) is called by `Service._sample` through `clamp_delta` at the normal cap; the first sample ramps at `FIRST_MOVE_SPEED`. The follower's own pose is tracked in the service.
3. `Service.dispatch` refuses every command except `record_stop` and `stop` while `sampler` runs.
4. `So101Arm(check=True)` calls `connect(calibrate=False)` (checked against lerobot's signature) and compares the bus calibration; a mismatch raises `CalibrationMismatch`.
5. `Service.slow` (default True) set by `set_slow`; `_speed(s)` caps at `SLOW_SPEED` (a third of the cap) for runs, ramp, back-to-start. The page sends `set_slow` on connect and on change.
6. `ready_report` returns `arm_ok`; the page marks every arm job "Needs a fix" when false.
7. `joint_problems` returns `(blocking, warnings)`; wrist_roll skips near-limit.
8. `run_check` prints `Details: <error>`.
9. `Service.halt` returns whether hold worked; failure sends `error` with the spoken line and status `stopped`. `So101Arm.hold` raises.
10. `camera` calls via `asyncio.to_thread`; `record_stop` keeps the job without `after` on a camera error.
11. The card registers a second scanner over its buttons; Space picks, Escape stops; the menu scanner resumes after Close.
12. `onTry` shows and speaks the line and clears the old failure text.
13-15. Copy, a check in `record_stop`, CSS and one `aria-live`.

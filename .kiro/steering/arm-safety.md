# Arm safety (hard rules)

- No test, hook or script may open a serial port, import `lerobot`, or move a real arm. Everything is tested with `--fake`, `FakeArm` and `FakeCamera`.
- The speed caps in `apps/arm-helper/service/motion.py` are the ones Alex set on 2026-12-03 after the first real run: JOINT_MAX_SPEED 120 deg/s, GRIPPER_MAX_SPEED 100 units/s, FIRST_MOVE_SPEED 20 deg/s, DEFAULT_SPEED 30 deg/s, SLOW_SPEED = DEFAULT_SPEED / 3. Never raise any of them further without Alex saying so. Nothing else may make the arm faster.
- On 2026-12-03, after testing `arm.sh teleop` on the real arm, Alex chose teleoperate-style teaching: after a ramped first move (FIRST_MOVE_SPEED, ends within 3 degrees of the leader) the leader's pose goes straight to the follower each tick, and the follower is created without `max_relative_target`, like `arm.sh teleop`. The same day he chose no Slow mode on the page (the service keeps `set_slow`, default off). Runs stay capped at JOINT_MAX_SPEED 120 deg/s through `clamp_delta`.
- Teaching chase: `Service._sample` in `apps/arm-helper/service/server.py` is the code path. After the ramped first move (FIRST_MOVE_SPEED) it follows the leader at up to JOINT_MAX_SPEED 120 deg/s through `clamp_delta`. Alex chose this on 2026-12-03 (line above), so it is allowed.
- When a move would go over a cap, the whole move is scaled down together (`clamp_delta`), so the arm stays on the straight line.
- STOP must keep working everywhere a move can happen, including slow runs, "Try again", and any new step.
- The "is the arm OK?" check never sends a motion command (no `command_joints`, no `hold`).
- Real-arm ports and marks live in gitignored local files (`arm.env`, `arm-marks.json`), never in git.

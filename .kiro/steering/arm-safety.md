# Arm safety (hard rules)

- No test, hook or script may open a serial port, import `lerobot`, or move a real arm. Everything is tested with `--fake`, `FakeArm` and `FakeCamera`.
- The speed caps in `apps/arm-helper/service/motion.py` are the ones Alex set on 2026-12-03 after the first real run: JOINT_MAX_SPEED 120 deg/s, GRIPPER_MAX_SPEED 100 units/s, FIRST_MOVE_SPEED 20 deg/s, DEFAULT_SPEED 30 deg/s, SLOW_SPEED = DEFAULT_SPEED / 3. LeRobot's `max_relative_target` stays 4 degrees per send (8 for the gripper). Never raise any of them further without Alex saying so. Nothing else may make the arm faster.
- When a move would go over a cap, the whole move is scaled down together (`clamp_delta`), so the arm stays on the straight line.
- STOP must keep working everywhere a move can happen, including slow runs, "Try again", and any new step.
- The "is the arm OK?" check never sends a motion command (no `command_joints`, no `hold`).
- Real-arm ports and marks live in gitignored local files (`arm.env`, `arm-marks.json`), never in git.

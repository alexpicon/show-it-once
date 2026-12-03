# Arm safety (hard rules)

- No test, hook or script may open a serial port, import `lerobot`, or move a real arm. Everything is tested with `--fake`, `FakeArm` and `FakeCamera`.
- Never raise the speed caps in `apps/arm-helper/service/motion.py`. Nothing may make the arm faster.
- STOP must keep working everywhere a move can happen, including slow runs, "Try again", and any new step.
- The "is the arm OK?" check never sends a motion command (no `command_joints`, no `hold`).
- Real-arm ports and marks live in gitignored local files (`arm.env`, `arm-marks.json`), never in git.

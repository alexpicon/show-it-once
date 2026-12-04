# Arm motion: fixes from the first real run (2026-12-03)

On the real SO-101 the follower dragged on the table, was too slow to teach with, and never replayed the gripper during a move.

## Current behavior
1. `clamp_delta` caps each joint on its own. Small-move joints arrive first, so the arm leaves the taught path.
2. A job's path keeps 5 joints (`s[:N_ARM]`). The gripper is held still during the move. A grip step is added only at the end.
3. A run moves at one fixed speed (DEFAULT_SPEED or the step's `speed`), not at the pace that was taught.
4. After the first ramp, teaching sends the follower through the cap, but at the old 30 deg/s it can't keep up with a hand.
5. Caps: JOINT 30, GRIPPER 30, FIRST_MOVE 8, DEFAULT 10 are too low.

## Expected behavior
1. When any joint would go over its cap, the whole move is scaled by one factor. All joints arrive on the same tick, on the straight line between the two poses. Everywhere `clamp_delta` is used.
2. The path holds 6 values (5 joints + gripper). A run replays the gripper. When a closing move (more than 10 units, then stops closing) ends, `grip_check` runs. Grabbed air stops the job with the same reason. Old jobs (5 values + grip step) still run.
3. The job stores `params.times` (seconds from the start of teaching, one per path point, optional). A run reaches each point at its taught time, never faster than the caps. A capped segment shifts the rest later. The ramp to the start pose stays at FIRST_MOVE_SPEED. Slow mode: 3 times as long, still capped. Old jobs use DEFAULT_SPEED. Step timeouts = expected time (x3 in slow) x 1.5 + 10 s.
4. After the first ramp the follower is sent the leader's pose every tick through `clamp_delta` at the joint cap. The recording is still the leader.
5. New caps (decided 2026-12-03): JOINT_MAX_SPEED 120 deg/s, GRIPPER_MAX_SPEED 100 units/s, FIRST_MOVE_SPEED 20, DEFAULT_SPEED 30, SLOW_SPEED = DEFAULT_SPEED / 3. `max_relative_target` stays 4 deg / 8 units.

## Unchanged
STOP works everywhere a move can happen. The "is the arm OK?" check never moves the arm. No test opens a serial port or imports lerobot.

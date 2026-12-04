# Design

- `motion.clamp_delta(current, target, max_step)`: per-joint cap k_i = min(max_step, joint or gripper cap). Factor f = min(1, min_i k_i/|d_i|). If f == 1 return target exactly, else current + d*f. Same tick arrival, straight line.
- Recording: `_sample` also stores a time per sample (`time.monotonic()` minus start; seconds). After trim and downsample the path has 6 values and `params.times` the same length. No end grip step for 6-value paths.
- Run, new jobs (`times` present): ramp to point 0 at FIRST_MOVE_SPEED. For each next point the segment has `dt` taught seconds (x3 in slow mode). Per tick: ticks_left = ceil(remaining time / TICK_S); the wanted step is remaining/ticks_left per joint, passed through `clamp_delta` at the cap (JOINT cap, or SLOW_SPEED in slow mode). Time is counted in ticks, so a fast test tick replays the same job quickly. If the cap slows a segment, later segments just start later.
- Run, old jobs: unchanged (`_go` at DEFAULT_SPEED or the step's fraction), now through the synchronised `clamp_delta`. 5-value points keep the current gripper value.
- Grab check: `closing_ends(path)` finds indices where the taught gripper closed by more than 10 and then stopped closing (a rise or the path end). After reaching that point the run calls `grip_check(read_joints()[GRIPPER])`; on a miss it holds, sends `check_result ok=false`, and stops.
- Timeouts: `armStepTimeoutMs(step, {slow})`: for steps with `times`, duration x (slow ? 3 : 1) x 1.5 + 10 s; otherwise the old formula with the new constants. The arm adapter passes its slow flag.
- Teaching follower: already one `clamp_delta` per tick after the first ramp; at the new cap it keeps up.
- Constants updated in `motion.py`, mirrored in `skeleton/src/safety.ts`, `arm-safety.md` rewritten.

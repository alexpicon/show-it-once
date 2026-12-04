# Tasks

- [x] 1. Joints move together (`clamp_delta` scales the whole move). Test: `apps/arm-helper/tests/test_motion_sync.py`.
- [x] 2. Replay the gripper in the path, keep the grabbed-air check, old jobs still run. Test: `apps/arm-helper/tests/test_gripper_path.py`.
- [x] 3. Replay at the taught pace (`params.times`), slow x3, timeouts from taught time. Test: `apps/arm-helper/tests/test_taught_pace.py` and `skeleton/src/arm-timeout.test.ts`.
- [x] 4. Teaching follows the leader every tick at the joint cap. Test: `apps/arm-helper/tests/test_teach_follow.py`. (Its 60 deg/s hand needs the new cap, so task 5 is committed first.)
- [x] 5. New caps and arm-safety.md. Test: `test_motion.py`, `test_speed_fraction.py`, `test_slow_service.py` updated.

## Review of step 20 (step 21)

- [x] 6. The grabbed-air check compares the gripper reading with the commanded closed value (within 1.0 = air), not a fixed 0. Test: `apps/arm-helper/tests/test_grip_target.py`.
- [x] 7. Let the gripper settle before that check (two reads 50 ms apart within 0.5, 300 ms at most; STOP cancels the wait). Test: `test_grip_settle.py`.
- [x] 8. Replay is scheduled by `time.monotonic()`, not tick counts. Test: `test_wall_clock.py`.
- [x] 9. (P2) Poses reject Infinity and NaN, times are capped at 600 s, a leader read error stops teaching with a plain line. Test: `test_pose_limits.py`.
- [x] 10. The `--check` CLI test uses a temporary marks file (`ARM_MARKS_FILE`), not the real `arm-marks.json`.

## Teaching on the real arm (step 22)

- [x] 11. Teaching follows the clock: each tick the allowed step is speed x real time since the last tick (at most 0.1 s), still through `clamp_delta` (new `dt` argument; the speed caps are unchanged). Test: `apps/arm-helper/tests/test_teach_clock.py`.
- [x] 12. The first move of teaching ends when every joint (gripper too) is within 3 of the leader, or after it ran as long as its starting distance needs at FIRST_MOVE_SPEED, whichever is first. Test: `apps/arm-helper/tests/test_teach_first_move.py`.

## Teleoperate-style teaching, no Slow mode on the page (step 23)

- [x] 13. After the ramped first move, teaching sends the leader's pose straight to the follower each tick, at teleoperate's 60 per second, with one leader read and one send per tick. Test: `apps/arm-helper/tests/test_teach_direct.py`.
- [x] 14. The follower is created without `max_relative_target`, like `arm.sh teleop`. Test: `test_so101_leader.py`.
- [x] 15. Runs read the follower once at the start and nothing per tick. Test: `test_taught_pace.py`.
- [x] 16. arm.html has no Slow mode box or note, the service defaults slow off, `set_slow` stays. Test: `web/src/arm-ready-fixes.test.ts`, `test_slow_service.py`.
- [x] 17. `arm-safety.md` and the README say teleoperate-style teaching and no Slow mode on the page.

## Safety fix to step 23 (step 24)

- [x] 18. The first move of teaching ends only when every joint (gripper too) is within 3 of the leader, never by time. After 1.5 s it chases the leader at JOINT_MAX_SPEED (still `clamp_delta`), so the switch to the direct copy is never a jump. Test: `test_teach_first_move.py`.

## First real pick-and-place (step 25)

- [x] 19. The job's start-spot picture (`mark`) is taken at `record_start`, before anything moves, and used by `record_stop`; a camera failure at the start still ends in the camera error at stop. The drop-off "after" picture stays at the end. Test: `apps/arm-helper/tests/test_start_picture.py`.

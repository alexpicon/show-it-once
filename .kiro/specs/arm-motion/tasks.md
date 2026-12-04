# Tasks

- [x] 1. Joints move together (`clamp_delta` scales the whole move). Test: `apps/arm-helper/tests/test_motion_sync.py`.
- [x] 2. Replay the gripper in the path, keep the grabbed-air check, old jobs still run. Test: `apps/arm-helper/tests/test_gripper_path.py`.
- [x] 3. Replay at the taught pace (`params.times`), slow x3, timeouts from taught time. Test: `apps/arm-helper/tests/test_taught_pace.py` and `skeleton/src/arm-timeout.test.ts`.
- [x] 4. Teaching follows the leader every tick at the joint cap. Test: `apps/arm-helper/tests/test_teach_follow.py`. (Its 60 deg/s hand needs the new cap, so task 5 is committed first.)
- [x] 5. New caps and arm-safety.md. Test: `test_motion.py`, `test_speed_fraction.py`, `test_slow_service.py` updated.

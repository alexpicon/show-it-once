# Tasks

- [x] 1. Leader arm teaching in `so101.py`. Test: `test_so101_leader.py` (stub lerobot; teaching returns leader positions and mirrors to follower).
- [x] 2. Live arm page. Test: `web/src/arm-live.test.ts` (teach adds menu item, runs through Engine, STOP while idle calls adapter.stop).
- [x] 3. Origin allow-list. Test: `test_origin.py` (evil origin rejected, localhost:5173 accepted).
- [x] 4. Safer motion constants and caps. Test: `test_motion.py` (units, first-move speed, default speed, gripper cap, max_relative_target).
- [x] 5. Speed as 0..1 fraction. Test: `test_speed_fraction.py`.
- [x] 6. Engine speaks adapter errors. Test: `engine.test.ts` ("I missed it." spoken exactly, no step id).
- [x] 7. No focus() in screen adapter, iframe key listener. Test: `adapter-run.test.ts` and `menu.test.ts` (iframe Space/Escape).
- [x] 8. Focus returns to menu list, Space works on buttons. Test: `menu.test.ts`.
- [x] 9. Camera needs MARK_* and warm-up. Test: `test_hiwonder_camera.py` (stub cv2).
- [x] 10. Honest STOP wording. Test: `menu.test.ts` and README grep in `safety.test.ts`.
- [x] 11. README opencv and `skill-format` test files in each app. Test: the files themselves, run via `npm run check:adapters`.

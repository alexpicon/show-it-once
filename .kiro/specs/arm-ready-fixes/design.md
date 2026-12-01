# Design

1. `So101Arm` opens `SO101Leader` (`LEADER_PORT`, id `leader`) next to the follower. `begin_teach/end_teach` toggle teaching; while teaching `read_joints` reads `leader.get_action()`, sends it to the follower, returns it. Fake mode untouched. Test: fake-lerobot stub module injected in `sys.modules` (no serial).
2. `web/arm.html` + `src/arm-live.ts`: `mountArmLive(doc, {adapter, speech})`. Menu + Engine + Teach buttons. STOP: `onStop` calls `engine?.stop()` then `adapter.stop()`.
3. `server.py`: `ALLOWED_ORIGINS`; pass `origins=` to websockets `serve`.
4. `motion.py`: `JOINT_MAX_SPEED` (deg/s), `GRIPPER_MAX_SPEED` (0-100 units/s), `FIRST_MOVE_SPEED`, `DEFAULT_SPEED`. `MAX_RELATIVE_TARGET_DEG=4` set on the follower config.
5. Step `speed` is a fraction in (0,1]; `validate_step` rejects others; run converts `fraction * JOINT_MAX_SPEED`. Missing means `DEFAULT_SPEED`.
6. `engine.ts`: `reasonOf(e)` returns `e.message` if non-empty, else generic text without ids.
7. `ScreenAdapter.run` drops `focus()`; `createMenu` also listens on iframes' documents (`attachDocument`).
8. Menu returns focus to `#sio-list` after STOP/control clicks; Space ignored only for text and range inputs.
9. `HiwonderCamera.snapshot` checks all `MARK_*` set, discards `WARMUP_FRAMES=10`.
10. Copy edit.
11. Add `skill-format.test.ts` to both apps and opencv to README.

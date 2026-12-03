# Arm-ready fixes: bugfix spec

Eleven defects found in review before the first real-arm test. Each one: current behavior, expected behavior.

1. **Teaching reads nothing on hardware.** `so101.py` opens only the follower. Expected: also open the SO-101 leader (`LEADER_PORT`, id `leader`); while teaching, `read_joints` returns the leader's positions and mirrors them to the follower.
2. **No page drives the real arm.** Expected: `web/arm.html` live mode with Teach (start, stop, name, add to menu), runs through Engine, STOP calls `engine.stop()` and `adapter.stop()` even when idle.
3. **Any website can drive the arm.** Expected: websocket Origin must be `http://localhost:5173` or `http://127.0.0.1:5173`.
4. **Motion is not slow enough.** Expected: `max_relative_target` about 4 degrees per send, `FIRST_MOVE_SPEED` about 8 deg/s, default replay about 10 deg/s, separate joint (degrees) and gripper (0-100) caps.
5. **TS and Python speed caps differ.** Expected: arm step speed is a 0..1 fraction of the Python cap, converted in `validate_step`. Missing speed means the safe default.
6. **Engine drops adapter errors.** Expected: both catch blocks speak the adapter's error message; generic line only when there is none. Step ids are never spoken.
7. **Pedals stop working after a screen job.** `el.focus()` moves focus into the iframe. Expected: no `focus()`; the menu also listens on the iframe document.
8. **Space does nothing when a button has focus.** Expected: after STOP or a control click, focus returns to the menu list; Space is the switch everywhere except text and range inputs.
9. **Camera check guesses.** Expected: `CameraUnavailable` ("I can't see the camera") unless all `MARK_*` are set; discard about 10 warm-up frames.
10. **STOP wording over-promises.** Expected: README and UI say STOP works when the page is focused; keep a hand on the power switch for first runs.
11. **README/hook gaps.** Expected: README lists opencv; each app has a test file named `skill-format` so the adapter-check hook finds tests.

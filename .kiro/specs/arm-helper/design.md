# Arm helper: design

## Layout
```
apps/arm-helper/
  src/            adapter.ts (ArmAdapter), protocol.ts (message types)
  service/        Python: server.py, arm.py, camera.py, cleanup.py, motion.py, checks.py
  tests/          vitest (adapter) and pytest (service)
```

## Service (Python 3.12, LeRobot venv, `websockets`)
- `server.py`: asyncio websocket on 127.0.0.1, `--fake` and `--port` flags. Routes JSON commands. `stop` is handled on a separate task so it is never blocked by a running move.
- `arm.py`: `ArmBase` with `read_joints()`, `command_joints()`, `hold()`. `FakeArm` simulates joints with simple stepping (and can simulate a missed grip). `So101Arm` wraps LeRobot, imported lazily so `--fake` never loads drivers.
- `camera.py`: `FakeCamera` (returns synthetic frames, can be told to "move the object") and `HiwonderCamera` (OpenCV, lazy import).
- `cleanup.py`: `trim_end_sag(samples)` and `downsample`. Pure functions.
- `motion.py`: `ramp_to_start(current, start, max_speed)` yields small increments. `clamp_speed` enforces `ARM_MAX_SPEED`, a constant in this file with no setter.
- `checks.py`: `mark_check(ref, frame, threshold)` using mean absolute pixel difference over the mark region. `grip_check(position, closed_value)`.

## Protocol (JSON)
In: `{type:"record_start"}`, `{type:"record_stop"}`, `{type:"check", step}`, `{type:"run", step}`, `{type:"stop"}`.
Out: `{type:"status", state}`, `{type:"check_result", ok, reason?}`, `{type:"done", stepId}`, `{type:"error", reason}`.

## Decisions
- The service duplicates no skeleton safety: it enforces only the physical speed cap and instant halt, which hardware needs. The skeleton still owns check ordering, STOP routing and speed clamping before the call.
- Mark check is simple pixel difference, honest about being weak. No ML.
- Snapshots are stored as small base64 grayscale arrays in `expect`, so skills stay JSON.
- Hardware code is written but never run by tests. Tests assert `--fake` imports no serial module.

## Tests
- pytest: `test_cleanup.py` (sag trim properties), `test_motion.py` (ramp never jumps, cap holds), `test_checks.py`, `test_server_fake.py` (websocket flow, stop mid-run, malformed input, no serial import).
- vitest: `adapter.test.ts` against a mock websocket, including the lost-connection reason and the skill format check (matches the `skill-format` hook).

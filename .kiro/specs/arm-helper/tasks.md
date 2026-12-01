# Arm helper: tasks

- [x] 1. Protocol types, `ArmBase`, `FakeArm`, `FakeCamera`. Test: `test_fake_arm.py` (no serial import, deterministic).
- [x] 2. `cleanup.py` trim end sag and downsample. Test: `test_cleanup.py` (sag removed, earlier samples untouched).
- [x] 3. `motion.py` slow ramp to start pose and speed cap. Test: `test_motion.py` (no step above cap, ramp reaches start).
- [x] 4. `checks.py` mark check and grip check, with plain reasons. Test: `test_checks.py` (object moved → reason; closed grip → "I missed it.").
- [x] 5. `server.py` websocket in `--fake` mode: record, check, run, stop, malformed input. Test: `test_server_fake.py`.
- [x] 6. STOP during a run halts at once. Test: `test_stop.py` (stop mid-move, arm holds, later commands still answered).
- [x] 7. `ArmAdapter` (TS) over websocket, lost-connection reason, steps match the skill format. Test: `adapter.test.ts` (mock socket).
- [x] 8. Hardware: `So101Arm`, `HiwonderCamera`, pedal notes and the honest line in the README. Test: `test_hw_import_guard.py` (fake mode never imports them; hardware is not run).

# Arm helper

SO-101 arm (follower + leader) through LeRobot. A TypeScript adapter in the browser talks to a small Python service over a localhost websocket.

**Honest line:** It replays the exact move and can't really see. The object goes on its mark. The camera check is not a safety system for people. Keep hands out of the reach. STOP works when the page is focused. Keep a hand on the power switch for the first runs.

## Run (no hardware)
```
python service/server.py --fake --port 8765
```
Tests: `npm test -w apps/arm-helper` (TypeScript) and `.venv/bin/python -m pytest` (service, from this folder).
The `.venv` is a local, gitignored venv that needs `websockets`, `pytest`, `pytest-asyncio`: `python -m venv .venv && .venv/bin/pip install websockets pytest pytest-asyncio`.

## Run (real arm)
Set `ARM_PORT` (follower serial port), optional `ARM_ID`, `CAMERA_INDEX`, `MARK_X/Y/W/H` (mark region in pixels), then run `server.py` without `--fake`. Tests never do this.

## Pedals (iKKEGOL USB foot pedal)
Set pedal 1 to send Space (the switch) and pedal 2 to send Escape (STOP) with the pedal's own config tool. No code needed: the menu already treats Space as the switch and Escape as STOP.

## Checks
- Mark check: mean pixel difference at the mark against the teach snapshot. Weak on purpose, no ML. Fails with "The object isn't on its spot." and the arm does not move.
- Grip check: gripper at fully closed after a grab means it grabbed air. "I missed it." and stop.
- No camera: "I can't see the camera." The check is never skipped.

# Arm helper

This is my SO-101 arm (follower and leader) driven through LeRobot. A TypeScript adapter in the browser talks to a small Python service over a localhost websocket.

**The honest line:** The arm replays the exact move and can't really see. The object goes on its mark. The camera check is not a safety system for people. Keep your hands out of the reach. STOP works when the page is focused. Keep a hand on the power switch for the first runs.

## Run with no hardware

```
python service/server.py --fake --port 8765
```

Tests: `npm test -w apps/arm-helper` (TypeScript) and `.venv/bin/python -m pytest` (service, from this folder).

The `.venv` is a local, gitignored venv. It needs `websockets`, `pytest`, and `pytest-asyncio`:

```
python -m venv .venv && .venv/bin/pip install websockets pytest pytest-asyncio
```

## Run with the real arm

I haven't run this on hardware yet.

Set these, then run `server.py` without `--fake`. My tests never do this.

- `ARM_PORT`: follower serial port.
- `LEADER_PORT`: leader serial port. Calibration ids are `follower` and `leader`.
- `ARM_ID`, `LEADER_ID`: optional, they override those ids.
- `CAMERA_INDEX`: optional camera number.
- `MARK_X`, `MARK_Y`, `MARK_W`, `MARK_H`: the mark region in pixels. You need all four. Without them the camera check refuses to run.

Then open `http://localhost:5173/arm.html` (from `npm run dev -w web`). The service only accepts that page's origin.

## Pedals (iKKEGOL USB foot pedal)

Use the pedal's own config tool. Set pedal 1 to send Space (the switch) and pedal 2 to send Escape (STOP). I didn't write any code for this, since the menu already treats Space as the switch and Escape as STOP.

## Checks

- **Mark check:** mean pixel difference at the mark against the teach snapshot. It's weak on purpose, no ML. If it fails, it says "The object isn't on its spot." and the arm doesn't move.
- **Grip check:** if the gripper is fully closed after a grab, it grabbed air. It says "I missed it." and stops.
- **No camera:** it says "I can't see the camera." The check is never skipped.

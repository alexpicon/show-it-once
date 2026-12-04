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

## First real run

Do these in order. Nothing here is tested on the real arm yet.

1. Plug in the follower, the leader and the camera.
2. `./find-ports.sh` lists the `/dev/cu.usbmodem…` ports. Unplug one arm and run it again to tell them apart.
3. `cp arm.env.example arm.env`, then fill in `ARM_PORT`, `LEADER_PORT`, `CAMERA_INDEX` and `LEROBOT_PYTHON`. `arm.env` is gitignored: your ports stay on this Mac.
4. `./start-arm.sh --check` asks "Is the arm OK?" and never sends a move. It connects without calibrating (the motors may go loose for a second, so hold the arm). If the calibration does not match this Mac it stops and says so. It must end with "Ready".
5. `./start-arm.sh` starts the service on the real arm. Then open `http://localhost:5173/arm.html` (from `npm run dev -w web`).
6. Press **Set up the camera**. Put the medicine bottle on its start spot, drag a box over it (Start spot) and a second box over the drop-off spot where it gets dropped off (Drop-off spot), then Save. The boxes go to `arm-marks.json` (gitignored). `MARK_X`, `MARK_Y`, `MARK_W`, `MARK_H` (pixels) still win for the start spot if you set them.
7. Teach with the leader arm (the follower copies it like `arm.sh teleop`: a slow first move to the leader's pose, then the leader's pose every tick): Start teaching, move it through the job once, Stop teaching, name it, Save job. The job keeps all six values (five joints and the gripper) and the time of each point, so it is replayed at the pace you taught, and the cup is grabbed and let go where you did it. Jobs saved earlier (five values, a separate grip step) still run, at 30 degrees per second. If a drop-off spot is set, a picture of it is saved with the job.
8. Run it at the pace you taught: the job takes as long as you took, and no joint goes above 120 degrees per second (the ramp to the start pose and Try again go at 20). There is no Slow mode on the page. Joints always move together: if one joint would go over its cap, the whole move slows down, so the arm stays on the straight line. Speed caps (set 2026-12-03): joints 120 degrees per second, gripper 100 units per second, first move to the start pose 20.
9. **STOP test first.** Before the first real run, start a job and press Escape (or the second pedal). The arm must stop at once. Keep a hand on the power switch.

`./start-arm.sh --fake` runs the same service with a fake arm and camera, no hardware. `--check` works with it too.

**The honest line:** the camera check only compares a small patch of the picture with how it looked when you taught the job. It replays the exact move and can't really see. It is not a safety system for people. The object goes on its mark. Keep hands out of the reach.

After a run, the page looks at the drop-off spot and says whether it looks like when you taught it. That is the same weak patch comparison. If it says the job didn't finish, "Try again" moves slowly back to the start pose and then runs the job's own checks first.

The page also runs the arm check on its own at the morning time (default 7:00) while it is open. A job whose check fails shows "Needs a fix" and will not move.

## Run with the real arm

`start-arm.sh` does this for you. By hand: set `ARM_PORT`, `LEADER_PORT`, optional `CAMERA_INDEX`, `ARM_ID`, `LEADER_ID` (calibration ids default to `follower` and `leader`), then run `service/server.py` without `--fake` using the LeRobot python. My tests never do this.

The service only accepts the page at `http://localhost:5173`.

## Pedals (iKKEGOL USB foot pedal)

Use the pedal's own config tool. Set pedal 1 to send Space (the switch) and pedal 2 to send Escape (STOP). I didn't write any code for this, since the menu already treats Space as the switch and Escape as STOP.

## Checks

- **Mark check:** mean pixel difference at the mark against the teach snapshot. It's weak on purpose, no ML. If it fails, it says "The medicine bottle isn't on its spot." and the arm doesn't move.
- **Grip check:** when the gripper finishes closing during a job (or at a grip step), if it is fully closed, it grabbed air. It says "I missed it." and stops.
- **No camera:** it says "I can't see the camera." The check is never skipped. With no start spot saved it adds "Set up the camera first." If the camera will not open it adds: "On a Mac, allow Camera for the Terminal app in System Settings, Privacy & Security, Camera."

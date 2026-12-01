# Show It Once

Someone shows a task once, and a person who can't use their hands runs it forever with one button. A caregiver teaches a robot arm (or a screen task), it lands on a switch-scanning menu, and the user picks it with a single switch.

**Honest lines:** The arm replays the exact move and can't really see. The object goes on its mark. The camera check is not a safety system for people. Keep hands out of the reach. STOP works when the page is focused. Keep a hand on the power switch for the first runs. If a check fails, it stops and says why.

## Layout
npm workspaces monorepo, TypeScript + Vite, plain DOM.

| Folder | Role |
|---|---|
| `skeleton/` | Shared skill JSON format, switch menu and scanner, speech, check/replay engine, safety rules. Adapters implement `record()`, `check(step)`, `run(step)`, `stop()`. |
| `apps/arm-helper/` | App 1. SO-101 adapter (TS) plus a Python websocket service (`service/`) with camera and grip checks. |
| `apps/screen-helper/` | App 2. Teaches by role + accessible name, checks before each click, three demo pages. |
| `web/` | Live link. Menu (space bar = switch, Escape = STOP), screen demos, arm skills as recorded clips with step and check logs. |

## Run
```
npm install
npm test                 # all workspaces
npm run dev -w web       # live link at http://localhost:5173
npm run build -w web
```

### Arm service, fake arm (no hardware, used by all tests)
```
cd apps/arm-helper
python -m venv .venv && .venv/bin/pip install websockets pytest pytest-asyncio
.venv/bin/python service/server.py --fake --port 8765
.venv/bin/python -m pytest
```

### Arm service, real arm (untested on hardware)
Set `ARM_PORT` (follower serial port) and `LEADER_PORT` (leader serial port; calibration ids `follower` and `leader` as in `arm.sh`), optionally `ARM_ID`, `LEADER_ID`, `CAMERA_INDEX`, all four `MARK_X/Y/W/H` (the camera check refuses without them), then run `server.py` without `--fake`. Set the foot pedals to send Space (switch) and Escape (STOP). Then open `http://localhost:5173/arm.html` (`npm run dev -w web`): teach, name, and run jobs on the real arm. The service only accepts that page's origin. Speed in a step is a 0..1 fraction of the Python cap in `motion.py`; replay defaults to 10 deg/s and the first move to 8 deg/s. See `apps/arm-helper/README.md`.

## Pre-existing code and libraries
- LeRobot (Hugging Face, Apache-2.0) and the Hiwonder fork, used for the SO-101 follower and leader arms. Used only in `apps/arm-helper/service/so101.py`.
- npm: `vite`, `typescript`, `vitest`, `fast-check`, `jsdom`.
- Python: `websockets`, `pytest`, `pytest-asyncio`; `opencv-python` (`cv2`) for the camera check on real hardware only (`hiwonder_camera.py`, never loaded in `--fake` mode or tests).
- Browser Web Speech API (`speechSynthesis`) for speech. No cloud services.
- Placeholder arm clips are generated with ffmpeg.

## Built with Kiro
- **Specs:** `.kiro/specs/{skeleton,screen-helper,arm-helper,live-link}` hold requirements, design, and tasks. Each app was built task by task from them.
- **Steering:** `.kiro/steering/` has product, tech, and accessibility rules.
- **Hooks:** `.kiro/hooks/` runs tests on save, an accessibility review on UI files, a secrets scan before `git commit`, and a skill-format adapter check.

MIT licensed.

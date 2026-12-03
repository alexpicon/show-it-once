# Arm ready: design

- `service/marks.py`: `MarksStore(path|None)` reads/writes `arm-marks.json` (`start`, `drop` boxes as fractions 0..1 of the picture, plus the `startRef` patch). Validates boxes. Path `None` = memory only (tests).
- `camera.py`: `snapshot(spot="start", region=None)`; `picture()` returns `(mime, w, h, bytes)`. `FakeCamera` draws a table and a cup (PNG, no image library; the real camera sends JPEG). New `CameraNotSetUp(CameraUnavailable)`.
- `hiwonder_camera.py`: region = `MARK_*` pixels (start only) else the fraction box from marks; no region = `CameraNotSetUp`.
- `ready.py`: `ready_report(arm, camera, marks, jobs)` returns `{ok, lines, summary, jobs}`; reads joints once; no command, no hold. `ArmBase.joint_ranges()`.
- `server.py`: commands `ready`, `picture`, `marks` (get/set), `proof`; `--check`; `record_stop` adds `after`.
- Skill gets optional `after` (frame json); validated when present.
- Web: `arm-live.ts` gains optional adapter methods (`ready`, `picture`, `marks`, `proof`); `arm-morning.ts` (time, text), `arm-camera.ts` (box maths), `arm-card.ts` (done/failed cards), slow-mode speed in `arm-slow.ts`.
- Shell: `start-arm.sh`, `find-ports.sh`, `arm.env.example`.
- STOP: every new run path goes through `engine`/`adapter.run`; `onStop` halts them all.

# Arm helper: requirements

Package `apps/arm-helper/`: TypeScript adapter (browser side) plus a Python 3.12 service using the LeRobot venv. Hardware steps are written but tested only with `--fake`.

## 1. Service and protocol
- 1.1 The service shall listen on a localhost websocket (`127.0.0.1` only) and speak JSON: commands in (`record_start`, `record_stop`, `check`, `run`, `stop`), messages out (`status`, `check_result`, `done`, `error`).
- 1.2 When started with `--fake`, the service shall use a simulated arm and camera, shall not open any serial port, and shall not import hardware drivers.
- 1.3 Where `--fake` is absent, the service shall use the SO-101 through LeRobot (not exercised in tests).
- 1.4 If a message is malformed or unknown, then the service shall answer with `error` and a plain reason, and shall not move the arm.

## 2. Teach
- 2.1 When `record_start` arrives, the service shall record the follower's joint positions while the caregiver moves the leader.
- 2.2 When `record_stop` arrives, the service shall return steps in the shared skill format (`action: "move"` or `"grip"`).
- 2.3 The service shall trim the end sag: drop trailing samples where only the wrist joints drift after the other joints settle.
- 2.4 When recording, the service shall save a camera snapshot of the object's mark as the step's `expect` reference.

## 3. Replay
- 3.1 Before the first move, the service shall move slowly from the current pose to the start pose, never jumping.
- 3.2 The service shall cap joint speed at the arm cap, and the cap shall not be raisable by a skill or a message.
- 3.3 When `stop` arrives, the service shall halt motion at once, in any state, and hold position.

## 4. Checks
- 4.1 Camera mark check: `check` shall compare the current camera frame at the mark with the teach snapshot. If the difference passes the threshold, it shall return "The object isn't on its spot." and the arm shall not move.
- 4.2 Grip check: after a grip step, if the gripper position is at or past the fully closed value, then the service shall return "I missed it." and stop.
- 4.3 If the camera is unavailable, then `check` shall fail with "I can't see the camera." It shall not skip the check.
- 4.4 The UI and service shall state the honest line: it replays the exact move and can't really see; the camera check isn't a safety system for people; keep hands out of the reach.

## 5. Adapter and switches
- 5.1 `ArmAdapter` shall implement `record`, `check`, `run`, `stop` by sending these commands over the websocket, and shall hold no safety logic.
- 5.2 If the websocket is closed or times out, then `check` shall return "I lost the arm connection."
- 5.3 Where a foot pedal sends a key, the first pedal shall act as the switch (Space) and the second as STOP (Escape), with no extra code.
- 5.4 STOP shall reach the service even if a run is in progress.

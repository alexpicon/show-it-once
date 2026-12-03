# Arm ready: requirements (EARS)

1. One-command start
   - 1.1 When the helper runs `start-arm.sh`, the system shall load `arm.env` and start the service with the LeRobot python on the real arm, and print one plain line saying so.
   - 1.2 If `arm.env`, the python path or a port is missing, then `start-arm.sh` shall stop with one plain sentence and start nothing.
   - 1.3 When run with `--fake`, `start-arm.sh` shall start the fake arm and camera with no hardware.
   - 1.4 `arm.env` shall be gitignored; `arm.env.example` shall hold only placeholders.
   - 1.5 When run, `find-ports.sh` shall list `/dev/cu.usbmodem*` without opening any of them.
2. Is the arm OK?
   - 2.1 When `ready` or `--check` runs, the system shall read all joints once, name joints near or past a calibrated limit, take one camera snapshot, check the start spot if set, and answer with plain lines and "Ready" or "Not ready: <first problem>".
   - 2.2 The check shall never send a motion command.
   - 2.3 When arm.html connects, or the morning time arrives while the page is open, the page shall run the check and show "Checked today 7:00 · Ready" or "Not ready since 7:00 · <reason>".
   - 2.4 While a job's check fails, the menu shall tag it "Needs a fix"; if picked, the page shall say "This one needs a fix. I told your helper." and not move.
3. Slow first runs
   - 3.1 While Slow mode is on (default), every run shall use a third of the step's normal speed, through the existing speed fraction, never above the caps; the first move to the start pose keeps the first-move speed.
   - 3.2 While it is on, the page shall show "Slow mode is on".
4. Camera setup
   - 4.1 When asked, the service shall return one camera picture.
   - 4.2 The page shall let the helper drag (or arrow-key) a Start spot box and a Drop-off spot box on that picture and save them to `arm-marks.json` through the service; `MARK_*` env vars win.
   - 4.3 If no start spot exists, a run shall refuse with "I can't see the camera. Set up the camera first."
5. Proof it worked
   - 5.1 When teaching ends and a drop-off spot is set, the system shall save a picture of it on the job as `after`; old jobs without it shall still load.
   - 5.2 When a run ends and the job has `after`, the system shall compare the drop-off spot with it and show and speak the result on a done card or a "didn't finish" card (Try again, Tell my helper, Stop).
   - 5.3 If there is no drop-off spot or no `after`, the page shall say nothing about proof.
   - 5.4 Try again shall first move slowly to the start pose and then run the job's own checks; it never re-grabs blindly.
6. Presses: the arm done card shall say "1 press instead of asking someone" and never show an invented by-hand number.
7. README: a "First real run" section, with the honest camera line kept.

# Arm-ready fixes, round 2: bugfix spec

Found in review of the arm-ready work (step 18), before the first real run. The first round of fixes is in `round-1/`.
Each item: what happens now, what should happen. P0 items get a failing test first.

## P0
1. **Slow mode aborts normal jobs.** At 3.3 deg/s a path over about 100 degrees outlasts the Engine's 30 s step timeout and the adapter's 60 s run timeout, so the arm stops partway with "This step took too long." Expected: an arm step's timeout comes from its path (largest joint travel / speed actually used, times 1.5, plus 10 s). Screen steps keep theirs.
2. **Teaching moves the follower faster than the caps.** `so101.py` sends the leader's action straight to the follower. Expected: the follower follows through the same per-tick cap as runs, the first teach move ramps at the first-move speed, the recording still records the leader. Done in the service layer.
3. **The service accepts run, ready, picture and marks while recording.** Expected: while teaching it refuses everything except `record_stop` and `stop`: "I'm learning a job right now. Stop teaching first."

## P1
4. `--check` is not hands-off: lerobot `connect()` toggles torque and may calibrate. Expected: connect without calibrating, stop with a plain message if the calibration does not match.
5. Slow mode lives in the page only. Expected: the service holds it (`set_slow`, default on) and applies it to every motion.
6. Arm-level problems (unreachable, joint past limit) do not block jobs. Expected: every arm job says "Needs a fix".
7. The joint check is too strict. Expected: near a limit only warns (5% of the range, none for wrist_roll); past the limit blocks.
8. `--check` hides the real error. Expected: a second line "Details: <error text>".
9. STOP can fail silently (`hold()` swallows errors). Expected: "I couldn't confirm the arm stopped. Switch off the power."
10. Camera on macOS: (a) permission hint, (b) camera calls off the event loop, (c) a camera error in `record_stop` keeps the job.
11. The "didn't finish" card cannot be used with one switch. Expected: the scanner scans its choices.
12. Try again gives no feedback. Expected: "Moving back to the start, slowly."

## P2
13. Plain words in the log. 14. Refuse to save a job where nothing moved. 15. 48 px Slow checkbox, one live region for camera messages.

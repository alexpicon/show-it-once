# Bugfix: no Done card after a real-arm run (2026-12-04)

## Current behavior (reported)
Real SO-101 and real camera, several times: Space on "Get my medicine" (one taught move step, 60 points, about 20 s, start mark and after picture). The arm did the whole move and put the bottle on the drop-off spot. The page never showed the Done card, and the chip never changed to Done. With `start-arm.sh --fake` the Done card shows every time. No logs from those runs.

## Expected behavior
After the move finishes, the Done card shows (with "I couldn't check the drop-off spot" if the camera fails) and the chip says "Done · the medicine bottle is at the drop-off spot" until a check finds the bottle back on its start spot.

## Root cause
**Not found. I could not reproduce it, so there is no fix in this step (no guess-fix).**

### What the code guarantees (read end to end)
- `run()` in `web/src/arm-live.ts` shows the Done card whenever `engine.run` returns `done`. Every wait after that is bounded: the after picture `hero.snap(2000)` is a race with 2 s, and `adapter.proof` gives up after 15 s and turns any error into a note. So once the service's `done` reaches the page, a Done (or "didn't finish") card shows within about 17 s.
- So the missing card means `engine.run` did not return `done`: the run's wait ended on something else (an `error`, a failing `check_result`, `status: stopped`, `replaced`, a closed socket, or the timeout).
- Any of those makes the Engine say the reason and send STOP, and STOP halts the arm. The arm finishing the whole move means that ending came at the very end of the move (or STOP had no effect).

### Ruled out, with reasons
- **A picture or picture_error answering the run's wait.** `ArmAdapter.run` only takes `done` with its step id; `picture`/`picture_error` are ignored (also tested in `adapter-picture-error.test.ts`).
- **A "busy" error.** During a run the page sends only hero pictures. The service answers those in parallel (`_is_busy_picture`), never with "I'm busy". The quiet check, `checkArm` and the hero's `marks()` are not sent during a run (`running` guard, `marksLoaded` after the first load).
- **A stray check_result.** The only `check` the page sends is answered before `run` is sent. During a run, only `_missed` sends a failing `check_result`, and that also stops the arm.
- **A timeout shorter than the run.** For a 20 s taught step, `armStepTimeoutMs` gives (9 s ramp allowance + 20 s) × 1.5 + 10 s = 53.5 s, the same in the Engine and the adapter. The after picture and proof come after `done` and have their own bounded waits.
- **The quiet check or the hero starting during the final picture.** The quiet check needs `running === false`, and `running` stays true until the card is up. The hero shares one picture in flight with the after picture. A failing picture or snapshot only adds a note.
- **Slow or failing camera.** Reproduced with the real service in fake mode (`--fake --slow-camera S --camera-fails FROM UNTIL`, 250 KB pictures like the real JPEGs): S = 0.3, 1.0 and 2.0 s, and failure windows over the start, the end of the run, the after picture and proof. The Done card and the Done chip showed every time.

### Still open (need a log from the real arm)
1. **The page on :5173 may be the other worktree.** NOTES step 45: :5173 served `kiroween-2026-arm` (branch `arm-upgrades`), and the service only allows origins on :5173. If the real-arm page came from that worktree, the runs used other code. I did not read it (outside this repo).
2. **A grip check at the very end of the path.** If the taught path ends with the gripper closing (the leader's claw shutting after the bottle is let go), `closing_ends` marks the last point, the real claw shuts on nothing and `_missed` says "I missed it." after the bottle is already down. The page then says that reason and shows no card. The fake shows this too for the same JSON, so it only looks real-only if fake-taught jobs never end that way.
3. **The connection ends right at the end.** A closed socket or a `replaced` (a second tab or tool connecting to the service) right as the move ends fails the run with "I lost the arm connection." or "This page is open in another tab."
4. **"Didn't finish" instead of Done.** If the drop-off spot doesn't match the taught after picture (the arm or a hand is in view), the page shows the "Didn't finish" card instead of Done.

Each one leaves a clear spoken line and status text. The next real run should note the status line (or keep the service terminal output), and that tells which one it is.

## The test that proves it (when found)
`web/src/arm-real-done.test.ts` runs the full Space → Done path against the real service in fake mode with a slow camera that fails over the end of the run, a 20 s taught step, the hero at 150 ms and the 2 s quiet check. It passes today, so it is a regression guard. When the cause is known, add its case here first (it must fail), then fix.

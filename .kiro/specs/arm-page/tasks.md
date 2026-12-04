# Tasks

- [x] 1. Spec and mock committed. Test: none (docs).
- [x] 2. Shared top bar with tabs and `aria-current` on both pages. Test: `topbar-tabs.test.ts`.
- [x] 3. Two-column layout, stacking, fixed sizes, sticky bar above content. Test: `arm-page-layout.test.ts`.
- [x] 4. Hero camera: snapshot, boxes, chips, 3 s refresh when idle, dark fallback. Test: `arm-hero.test.ts`.
- [x] 5. Result card with real before/after crops, snapshot around a run. Test: `arm-shots.test.ts`.
- [x] 6. Job thumbnails stored on save and shown in Jobs with tags. Test: `arm-thumb.test.ts` and a skill-format case.
- [x] 7. "Mark the spots" dialog with fixed sizes and keyboard boxes. Test: `arm-dialog.test.ts`.
- [x] 8. Accessibility checks: switch scanning on the new layout, one live region, alt text, reduced motion, targets. Test: `arm-page-a11y.test.ts`.

## Step 27: polish from the live page

- [x] 9. Empty result slot shows a quiet dashed placeholder with "Before" and "After" tiles, same size. Test: `arm-slot-empty.test.ts`.
- [x] 10. Done card stays until Close or the next run (no 15 s auto close). Test: `arm-done-stays.test.ts` (old auto-close case removed from `arm-proof.test.ts`).
- [x] 11. Jobs panel no longer repeats the long safety paragraph; it stays in the footer, Jobs keeps the list and the Space hint. Test: `arm-jobs-safety.test.ts`.

## Step 28: sharp camera pictures

- [x] 12. Page picture sent at 1280 px wide, JPEG quality 85; the mark patch is unchanged. Test: `test_picture_sharp.py`.
- [x] 13. Hero uses `object-fit: cover`; spot boxes use the same cover math. Test: `arm-hero-cover.test.ts`.
- [x] 14. A second page tells the older page ("replaced"); the older page says "This page is open in another tab. Use that one, or reload here." instead of the lost-connection line. Tests: `test_second_page.py`, `adapter-other-tab.test.ts`.
- [x] 15. The check runs when the page connects and the old saved line is replaced at once by "Checking the arm…". Test: `arm-connect-check.test.ts`.
- [x] 16. Wording: the demo job is "Bring my medicine". Arm page and service say "the medicine bottle" and "the tray" (button stays "Drop-off spot"). Tests updated: `test_ready.py`, `test_checks.py`, `test_proof.py`, `arm-proof.test.ts`, `arm-slot-empty.test.ts` and others.

## Step 30: live camera

- [x] 17. Camera stays open: opened once (lazily), a background thread holds the newest frame, picture/snapshot use a frame read after the call began, errors as before, reopen on the next call, closed at shutdown. Tests: `test_latest_frame.py`, `test_hiwonder_camera.py`.
- [x] 18. Live hero: refresh about 6 times a second while idle (`HERO_EVERY_MS` 150), one request in flight, no flash or layout change, 3 s under reduced motion. Test: `arm-hero.test.ts`.

## Step 31: the hero stays alive while teaching and running

- [x] 19. "picture" is answered while teaching or running (read off the event loop, never touches the arm, a slow camera never holds up the run, teach or STOP); every other command keeps its guard. Tests: `test_picture_busy.py`, `test_teach_refuse.py`.
- [x] 20. The hero keeps refreshing while teaching and running at the idle rate (calm rate under reduced motion); it pauses only while the Mark the spots dialog is open. Test: `arm-hero.test.ts`.

## Step 32: picture errors stay with the picture

- [x] 21. A failed "picture" answers `{"type":"picture_error","reason":...}` instead of "error", and the adapter's `picture()` takes only "picture_error", so a camera hiccup can't fail a pending teach or run (or take another command's error). Tests: `test_picture_error.py`, `adapter-picture-error.test.ts` (`test_marks.py`, `test_camera_fixes.py` updated).

## Step 33: fixes from the real arm

- [x] 22. The grabbed-air check is a miss only when the claw shut all the way (reading at or below `GRIP_CLOSED_VALUE` 0 + `GRIP_SHUT_TOLERANCE` 5), whatever the job commanded. Tests: `test_grip_target.py`, `test_grip_settle.py`.
- [x] 23. Saving the spots with a broken camera answers "error" again (only the picture call answers "picture_error"), so the adapter's `marks()` fails with the reason. Test: `test_picture_error.py`.
- [x] 24. Live state chip on the hero: quiet check every 2 s while idle (no overlap, none while teaching/running/Mark the spots open), Ready green / Not ready red / Running amber / Done green until the bottle is back; quiet checks leave the "Needs a fix" tags alone. Test: `arm-chip.test.ts` (`arm-hero`, `arm-connect-check`, `arm-ready` updated).

## Step 34: chip width and stale tag

- [x] 25. The hero state chip is as wide as its text (`width: fit-content`) up to a max width; long text still ends with an ellipsis and the full text stays in the live region. Test: `arm-chip.test.ts`.
- [x] 26. The quiet 2-second check clears a job's "Needs a fix" tag and reason line when that job's check now passes; it never adds the tag. Test: `arm-chip.test.ts`.

## Step 35: refusal card

- [x] 27. Pressing a job that "Needs a fix" shows a fixed-size refusal card (red border and ✕, "Can't run <job>", the reason, "Put it back on its start spot, and I'll be ready.", before tile = current start-spot crop, after tile empty) and says "Can't run <job>. <reason>". "I told your helper." only when sent; nothing about the helper with no topic. It closes when the job's check passes, on Close, or when a run starts. Test: `arm-refusal.test.ts` (`arm-ready` updated).

## Step 36: refusal card polish

- [x] 28. The "Can't run" card shows one tile, "Start spot now" (start box grown 3x around its center, clamped to the picture, with the box outlined in mint dashed), and no After tile; the text column takes the width. Alt: "The start spot now, with no medicine bottle on it". Test: `arm-refusal-tile.test.ts`.

## Step 37: live result slot

- [x] 29. The result slot's placeholder shows "Start spot · now" and "Tray · now" (3x context crop, mint outline) from the hero's latest picture, updated with it (no extra camera requests), with the text "The arm watches both spots. After a run, the before and after pictures show here."; no picture or no spots keeps the empty dashed tiles. Cards still replace it. Test: `arm-slot-live.test.ts`.

## Step 38: slot class clash

- [x] 30. The filled result slot uses the class `spots-live`, not `live`, so the global `.live` red pulsing dot rule no longer collapses it. Test: `arm-slot-live.test.ts` (no `live` class, no non-`.proof-empty` rule matches it).

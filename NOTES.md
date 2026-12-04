# Build log

**Open question for Alex:** the teaching first move goes from 20 to 120 deg/s after 1.5 s (`server.py` `FIRST_CHASE_AFTER`), not on arrival. Keep the timer or switch at arrival? Left untouched.

My notes from building Show It Once in Kiro, step by step. I wrote these as I went so I'd have real material for the write-up.

## Where things stand

Everything passes with the fake arm: skeleton 36, screen-helper 36, arm-helper 10 vitest and 70 pytest, web 34. `npm run dev -w web` serves the live link on :5173. The arm service runs with `--fake`.

## What got built

### Step 0: setup
- Hooks use Kiro v1 JSON (`.kiro/hooks/*.json`, scripts in `.kiro/hooks/scripts/`). Kiro has no pre-commit trigger, so my secrets scan is a PreToolUse hook on shell calls that contain `git commit`. The UI review hook matches `.html`, `.css`, and ts under `ui/` or `page(s)/`.
- Each workspace runs `vitest run --passWithNoTests`. The adapter-check hook calls a `check:adapters` script in each adapter and skeleton workspace, which runs the tests matching "skill-format".
- Did git init, `.gitignore`, MIT `LICENSE`, three steering files, four hooks, workspaces, and `npm install`.

### Step 1: specs
- Wrote four specs in `.kiro/specs/{skeleton,screen-helper,arm-helper,live-link}/`. Each has requirements, design, and 8 tasks with the tests named.
- Choice: the skeleton clamps speed (`MAX_SPEED`), and the arm service also enforces its own hard cap and an instant halt.
- Choice: the screen helper fails on duplicate matches instead of picking one.
- Choice: the live link uses a same-origin iframe, a `RecordedArmAdapter`, and placeholder clips. I left the Chrome extension out. It's a stretch goal.

### Step 2: skeleton
- Built all 8 tasks in `skeleton/src/`: skill format, adapter plus `FakeAdapter`, safety, scanner, speech, engine, menu and css. 30 tests at the time.
- Choice: one `Engine` per adapter holds the run and STOP state, and `runSkill` is a thin wrapper.
- Choice: `MAX_SPEED` is 0.5, and the timeouts (5s check, 30s run, 3s stop) are placeholders in `safety.ts`.
- Added `jsdom` as a root devDependency for the menu tests.
- The tests only cover roles, aria-live, keys, and css rules. Contrast, focus ring, and screen reader checks still need me in a browser.

### Step 2: screen helper
- Built all 8 tasks in `apps/screen-helper/src/`: a11y, recorder, adapter, three demo pages with css, and the index. 35 tests at the time.
- Choice: the adapter imports the skeleton by relative path (`../../../skeleton/src`).
- jsdom has no layout, so visibility ignores size. It only looks at the `hidden` attribute, `aria-hidden`, and display/visibility.
- Page status text comes from `data-status` attributes. Teaching is `adapter.startTeaching()` and then `record()`.
- Contrast is checked with computed ratios in `pages-a11y.test.ts`. I still need to look at the pages in a real browser.

### Step 2: arm helper
- Built all 8 tasks: the Python `service/` and the TS `src/` adapter. 49 pytest and 9 vitest at the time.
- The LeRobot venv has no websockets or pytest, so I made a local gitignored `apps/arm-helper/.venv`. The service is pure Python, no numpy.
- Added a `recorded` out-message that carries the steps, and `adapter.startTeaching()` then `record()`.
- A move step holds a 5-joint `path`. A `grip` step has `close: true`.
- `so101.py` and `hiwonder_camera.py` were written but never run. Units and caps were placeholders.

### Step 2: live link
- Built all 8 tasks in `web/`: app, recorded arm adapter, clip player, log view, demo frame, store, three arm skills with logs, and ffmpeg placeholder clips. 27 tests at the time.
- Choice: demo pages are inlined from the screen-helper HTML with `?raw` into a same-origin iframe.
- Choice: "hide" removes the button, so the reason is "I can't find Join."
- Screen steps carry `params.page`. Arm logs live in `src/skills/arm-logs.json`.
- Only the press-the-clock recording has the failed check, so no successful clock run ships yet.
- The build test builds to a temp dir.

### Step 3: finish up
- All workspace tests passed with no fixes. I checked `npm run dev -w web` and got HTTP 200.
- Wrote the first README and notes. The dev server port is just Vite's default, 5173.

### Step 4: arm-ready fixes
- I reviewed the first build before going near the real arm and found 11 problems. I wrote them as a bugfix spec in `.kiro/specs/arm-ready-fixes/` and Kiro landed all 11, every task ticked.
- Teaching now reads the leader arm (`LEADER_PORT`, id `leader`) and mirrors it to the follower.
- New page `web/arm.html` drives the real arm: teach, name, add to the menu, and run through the Engine. Taught jobs are stored in localStorage under `sio.arm.live.v1`.
- The websocket only accepts the page's origin (`http://localhost:5173` or `http://127.0.0.1:5173`). I also let through clients with no Origin header. Browsers always send one, so that only covers tests and local scripts.
- Motion is slower. About 4 degrees per send, first move about 8 deg/s, default replay about 10 deg/s. Gripper caps are separate: 30 units/s and 8 units per send.
- Step `speed` must be a 0..1 fraction of the Python cap. Anything else is rejected, and a missing speed gets the safe default.
- The engine now speaks the adapter's error message, and never speaks step ids. A step timeout says "This step took too long."
- Pedals keep working after a screen job, because I removed the `el.focus()` that pulled focus into the iframe. After STOP or a control click, focus goes back to the menu list. Space is the switch everywhere except text and range inputs, and `select` elements also pass Space through.
- The camera check no longer guesses. Without all four `MARK_*` it says "I can't see the camera" and does nothing. It also throws away about 10 warm-up frames.
- STOP wording is honest now: it works when the page is focused, and I keep a hand on the power switch for the first runs.
- README lists opencv. Each app has a test file named `skill-format` so the adapter-check hook finds tests.
- Counts after this step: 70 pytest, skeleton 36, arm 10, screen 36, web 34.

## What Kiro did well
- Specs first worked. Requirements, design, then tasks with the tests named meant each piece came out checkable, and I could tick tasks off.
- Steering kept it on my rules. The accessibility rules and the adapter interface showed up in the code without me repeating them.
- The skeleton ended up real. Both apps go through the same engine and skill format, and the adapters stay thin.
- It was good at tests. The property-based ones (`fast-check`) cover the skill format round trip, scanner timing, the speed clamp, and the screen helper's names.
- The bugfix spec format (current behavior, expected behavior) was a clean way to hand it a list of problems.

## What Kiro got wrong
- The first arm build didn't read the leader arm. `so101.py` only opened the follower, so teaching on real hardware would have recorded nothing. The fake arm hid this because tests never touch a real port. Fixed in the bugfix spec.
- The engine swallowed error messages. Adapter failures turned into a generic "Step N failed.", so "I missed it." never got spoken. I'd even written this down as a known gap. The bugfix spec fixed it.
- It left no page that could drive the real arm, and any website could connect to the websocket. Both fixed.
- Motion caps were too fast, and the TS and Python speed caps disagreed. Fixed with 0..1 fractions.
- The camera check guessed when no mark was set. Now it refuses.
- The pedal bugs were focus problems that only show up with a real keyboard-style switch. Tests didn't catch them.
- The pattern: green tests on the fake arm told me very little about the real one. A human review caught what the tests couldn't.

## Still untested on real hardware
- `so101.py` and `hiwonder_camera.py` have never run on the real arm or camera. They're tested only with stubbed lerobot and cv2. The speed and joint caps are still placeholders to tune.
- Reading the leader arm and mirroring to the follower, with the real `LEADER_PORT`.
- The foot pedals (Space and Escape) with the real menu.
- Setting the mark region and the camera check against a real object.
- The browser accessibility pass: contrast, focus ring, screen reader, real speech, clip playback.
- The arm clips in `web/` are ffmpeg placeholders, not real recordings of my arm.
- Nothing is deployed yet.

## Step 5: round 2 (software parts)
- Built mixed jobs (RoutingAdapter, `mixed` kind, "Call for help"), switch timing math, ADAPTER.md + scaffold hook, and the help-chime adapter with a menu job. One commit per task, tests green.
- Choices: the router's default owners map also gives `press` to the arm (shipped arm skills use it, not `grip`); "Call for help" reuses only the `press` step of the recorded call-button run; `MIN/MAX_DWELL_MS` moved from menu.ts to scanner.ts so calibration can use them; the hook trigger name `UserTriggered` and prompt action are my guess at the Kiro hook schema, so check it in the IDE. Screen layout redesign and calibration screen left for the mock.
- Not run: arm-helper's Python tests (untouched). Chime not heard in a real browser.

## What Kiro did well and badly in step 5
- Good: the spec-then-tasks flow with a named test per task kept each commit small and green. The scaffold script's own test (temp dir, bad names, no overwrite) caught nothing wrong, but it's what let me trust it. The scaffold's generated test passed after one change, since there's no audio in node.
- Bad: I made small mistakes it only caught by running tests (a wrong example in my calibration test, a double-replaced import from a regex edit, macOS `sed` failing silently). The scaffolded skill-format test needs a fake context for any adapter that touches the browser. I can't verify the hook schema without the IDE.

## Step 6: round 2 fixes
- Fixed: shipped arm skills now only use `move` (with a path) and `grip`, `press` is gone from the router, and a pytest contract test runs every shipped arm step through `validate_step`; "Call for help" runs Call Mom and Join before the arm; the chime is a sine at gain 0.3 with 50 ms ramps, check() needs a running context, STOP during resume() starts nothing; the chime job is kind `other` (new skill kind, `mixed` only for several adapters); the new-adapter hook is now manual steering `/new-adapter`; the scaffold removes its folder on failure.
- Choices: kind `other` is my name for a single non-arm, non-screen adapter; the arm paths in the shipped skills are placeholder joint values, not recorded ones; "Call for help" reuses `s2` of the call-button skill as its arm step; the other four hooks already matched v1 (trigger names checked against a list in `hooks.test.ts`, which is my reading of the docs).
- Fixes 1, 2 and 4 share `mixed.ts`, so they went into two commits instead of three. Tests: see `npm test` and arm pytest (81 + the scaffold and hook tests).

## Step 7: layout and switch setup
- Live link now has a one-sentence top line, two columns (menu 40% / demo page 60%, stacks under 800px), big status above the page, one log under it, arm clip swapping in for the page during arm steps, a red teaching banner with step count and Save/Cancel, and a "Set up my switch" screen (5 cues, `scanTimeFromDelays`, spoken result, saved in localStorage). Spec in `.kiro/specs/layout/`, one commit per task, all tests green.
- Choices: skeleton `Menu` got two small additions only (`setScanTime`, `spotlight`); the clip shows for any non-`click` step (screen steps are `click`), and the page returns when the job ends or STOP; spotlight on a new job clears after 4 s or at the next scan step; the setup also has an on-screen "Press here" button; Escape cancels setup and the menu STOP still fires; typing a name in the banner still types Space (existing rule); the arm-recordings note moved into About.
- Not checked: real browser look (iframe height 600px vs the video call page, cyan ring on the red banner), real beep and speech, narrow-screen stacking by eye.

## Step 8: layout fixes
- Fixed 8 review items (spec in `.kiro/specs/layout-fixes/`, one commit each, tests green): missed cues left out of setup (under 3 presses keeps the old time), STOP cancels setup, setup keys work in the iframe, setup start and cues announced, clip badge has both texts, `[hidden]` always wins, no teaching/job overlap, status says "Scanning...".
- Choices: skeleton `Menu` got an optional `onScan` callback; "missed" means no press within 5 s; setup tests share `web/src/setup-helpers.ts`; the CSS fix for item 6 landed in the item 5 commit.
- Not checked in a real browser: the live region wording by ear, and Space from inside the iframe with a real pedal.

## Step 9: Studio look
- Live link restyled (steering `.kiro/steering/design.md`, spec `.kiro/specs/studio/`, one commit per task, all tests green): top bar with STOP, serif job title, hand-drawn SVG marks, true job rows (taught info, run counts in localStorage, kind tags), lit-job card with SPEAKING bars and dwell line, checks timeline with measured seconds, arm clip card, status bar, quiet helper panels, restyled demo pages, local fonts via `@fontsource` (Newsreader, Hanken Grotesk).
- Choices: skeleton `Menu` got optional `renderItem` and `onHighlight`, `Speech` got `onSpeaking`, `Skill` got optional `taught`; menu rows now hold more text, so tests read the row's `aria-label` (the full name with kind); "Jobs · n taught" counts all menu jobs; the run count only counts finished runs; the timeline's seconds are one step's check plus run; the call page keeps `#status` text (Calling Mom., Joined call with Mom.) for tests and screen readers and shows the new state line ("Ringing her tablet…", "Connected") separately; focus ring stays 4px (existing test); "Arm: connected" on arm.html is the label you asked for, not a live connection test.
- Not checked in a real browser: how it looks (spacing, blur room, font loading in the iframe), contrast by eye, the SPEAKING bars with real speech, the dwell fill timing, narrow-phone stacking.

## Step 10: Studio fixes
- Fixed all 12 review items (spec `.kiro/specs/studio-fixes/`, one commit each, tests green): 300px call surface with checks and arm clip on the first screen, demo page picker moved into Teach a job, plain step labels, "under 0.1 s", one short safety line (full text in About), one quiet control style for the three helpers, "Taught here" for old jobs, per-utterance speech token, SPEAKING in ink (test shows 6.35:1 green vs ink at 7+), check/cross/square/ring dots with words, run-count rule test, OFL.txt per font in `web/public/fonts/` plus README.
- Choices: the three helper controls stay `<details>` and a button but look identical (48px, 1px outline, +/- sign) so existing tests and keyboard behavior hold; narrow screens keep a 560px page; the layout-columns test now checks the 560px on narrow screens only; fix 4's code landed with fix 3; font licences sit in `public/fonts/<font>/OFL.txt` (copied from the fontsource packages), not beside the hashed font files.
- Not checked in a real browser: whether CHECKS and ARM CLIP really fit at 1440x900, and how the new glyph dots and control buttons look.

## Step 11: demo pages fit the frame
- Demo pages are now a full-height column (room flexible, round controls 80px, status at the bottom), no inner scrolling at the 300px wide-screen frame or the 560px phone frame; checked in headless Chrome at 800x300 (headless can't go below ~500px wide, so 360px wasn't truly checked); new test in `layout-columns.test.ts` checks the CSS layout and a height budget; round buttons went from 96 to 80px (still over 64).

## Step 12: Chrome extension
- Task 1: extension skeleton in `apps/chrome-extension` (MV3 manifest, clock-hand icons made by `npm run icons`, vite build to `dist`, jobs in chrome.storage.local as skill JSON). Spec in `.kiro/specs/extension/`.
- Task 2: teaching from the side panel (steps in plain words, `type` steps, no passwords or card/one-time-code fields, url per step, Save asks name + Taught by, Cancel discards). Recorder got optional `url`, `spot`, `onStep`; clicks on text boxes are no longer recorded (the typing is).
- Task 3: jobs run across pages (`tab-adapter.ts` opens or reuses the tab, waits for load, follows navigation; Engine checks each step; panel has Run, Checks list, STOP). Choice: the Engine check timeout is 20 s here (it includes page load); the skeleton's 5 s constant is unchanged.
- Task 4: switch mode (`overlay.ts` Studio scanning menu in a shadow root, jobs read aloud as they light, Space/Escape only while on and not in a text field, panel toggle saves `switchMode` in storage). Overlay is built on the skeleton Scanner and Speech, not the skeleton Menu (the Menu is a full page with controls).
- Task 5: while a job runs, Space or Escape on the page (or in the panel) stops it at once, even in a field; same path as STOP (Engine.stop).
- Task 6: a failed step shows and speaks Try again / Skip this step (not on the last step) / Tell my helper on the scanning menu (also as panel buttons). Tell my helper = Chrome notification, plus ntfy.sh/<topic> with job name and reason only if a topic is set (letters, numbers, - and _ only; off by default; explained in Settings). Panel Settings also has speech, scan time, compare.
- Task 7: Settings has "Compare: replay by spot" (off by default, demo label). When on, the service worker first replays by stored x,y (no checks, reports what each click hit), then runs ours; the checks list shows both side by side per step. Spot points are saved in the job (`params.x`, `params.y`) at teaching time. Spot replay really clicks whatever is at that point, as a screen recorder would.
- Task 8: video call demo page has "Redesign" (round controls move to the top, same names) and "Rename" (Join becomes Answer, so a Join step fails with "I can't find Join."). Header row now holds the two switches (48px targets); not checked by eye in a real browser at the 300px frame.
- Task 9: README has "Install the extension" (3 steps; `dist` is gitignored so step 1 builds it) and a 2 minute test; the demo pages run on their own at http://localhost:5174/video-call.html via the new `npm run pages -w @show-it-once/screen-helper`, because the live link shows them in an iframe the extension does not enter.

### Step 12 summary
- The screen helper is now a Chrome extension (`apps/chrome-extension`, spec in `.kiro/specs/extension/`): teach on any site, run across pages, switch mode overlay, any press stops, failure choices, compare by spot; 9 tasks, one commit each, all tests green.
- Reuses skeleton Engine/Skill/Scanner/Speech and screen-helper ScreenAdapter/Recorder by import; recorder gained `type` steps, url, spot. Live link and old tests untouched and green.
- Not checked in a real Chrome: loading `dist`, real navigation timing, speech, the overlay on real sites, the demo page header at the 300px frame.
- Task 2: `Engine.rehearse` (skeleton): checks all, runs safe steps only, final and arm steps never run, arm only pinged if configured; extension rehearses in an inactive tab it never shares and closes it.
- Task 3: daily `sio-morning` alarm (default 7:00, time in Settings), `Check my jobs now`, last check per job in storage and shown as 'Checked today 7:00 · OK' / 'Broken since … · reason'.
- Task 4: a broken job sends a Chrome notification ('<job> broke: <reason> Fix it?') and the same text to ntfy if a topic is set; the switch menu tags it 'Needs a fix'; picking it says 'This one needs a fix. I told your helper.' and never runs it.
- Task 5: `Fix it` in the side panel: runs the safe steps before the broken one, opens that page, says 'Show me <step> again', takes only the first click or typing, replaces just that step (id and final kept), re-rehearses the job, shows 'Fixed · took n s'; Cancel changes nothing.
- Task 6: demo flow test on the real video call page (Rename → 'I can't find Join.' → alert → Fix it → Answer → passes), README 'How to test it' step 6.

### Step 13 summary
- Jobs now rehearse themselves (spec `.kiro/specs/rehearsal/`, one commit per task, all tests green): `final` steps, `Engine.rehearse` (never runs final or arm steps), daily 7:00 alarm, helper alerts, "Needs a fix" tag, "Fix it" for one step.
- Choices: the notification repeats on every rehearsal that finds the job broken (no once-only rule); the arm is only pinged if a `pingArm` is passed (the extension has none); Fix it replaces the step but keeps its id and final mark; a fix re-rehearses and may notify again if still broken.
- Not checked in a real Chrome: the alarm firing, background tabs, notification click (no action yet), speech, the "Needs a fix" tag by eye.

## Step 14: extension fixes
- Spec in `.kiro/specs/extension-fixes/`, ten tasks, one commit each, all tests green. Fixed: compare mode pressing final steps twice (spot replay shows "Skipped: final step"); a job with no final step now counts its last step as final; panel reads `lines` again; one run at a time (also not during a rehearsal); STOP keys captured before content init and during rehearsals; late navigation no longer force-navigated over; worker kept awake by a port, running job in `storage.session` ("was cut off" notice after a restart), morning alarm only set when missing or changed; card/code fields skipped by name, id, label, placeholder; ntfy 5 s timeout with spoken fallback; failure choices work from a text box; panel h1, overlay listbox focus + one live region.
- Choices: before content init finishes, any Space or Escape sends STOP and is swallowed (harmless if nothing runs, unless focus is in a text box); while a rehearsal runs, the page the person has open also sends STOP on those keys; the keepalive alarm stays as a backup next to the port; the fallback line for a failed phone alert is spoken only when a person is there (a failed run's "Tell my helper", a picked broken job), not in the 7:00 check.
- Not checked in a real Chrome: the port really holding the worker awake, navigation timing (grace is 1.5 s), screen reader output of the listbox, focus moving into the overlay listbox when the scan starts.

### Step 14 summary
- Ten review fixes in the Chrome extension, each with its own test, spec in `.kiro/specs/extension-fixes/`.
- One commit per fix, tests green before each; nothing pushed.
- Not checked in a real browser (see above).

## Step 15: teach fixes
- Spec in `.kiro/specs/teach-fixes/` (bugfix, design, tasks), one commit per fix, tests green before each. Fixed: teaching on a tab open before install/reload (a new content copy replaces a dead one via `takeover.ts`; `teach-on` must answer `recording: true`, else inject once, else "I can't record on this page…"; clicks from another tab and an uncaught first click now tell the panel); a refused Save keeps the teaching; the failure card shows the reason as the dialog description; Redesign/Rename saved in localStorage, applied on load and on the storage event, so "Check my jobs now" sees Rename.
- Choices: 1c and 1d share one commit; the 2 s "didn't catch that" check only arms on a first click on a named control (not fields, passwords, unnamed); it uses a new `teach-click` message. Node 25's own `localStorage` breaks jsdom's, so the page tests use an in-memory one (`mountDemoPage(doc, { storage })`). README step 2 and 6 updated.
- Not checked in a real Chrome: that the dead-copy takeover really happens after an extension reload, the real injection, and the storage event between two real tabs.
- Step 16 task 1 (proof it worked): `success: { text }` on the job, guessed while teaching (live region first), waited for after a run (setting, 60 s), 'No answer' demo switch. Choices: Try again re-runs the whole job; after a page change the new page has no 'before', so no guess.
- Step 16 task 2 (presses saved): `byHand` counted on the real page while teaching (focus-order position + 1 per click, row-column QWERTY per character; capitals as small letters, other characters as the last bottom-row key), refreshed after each successful run, shown on the job card and the overlay; README paragraph.
- Step 16 task 3 (AI suggests the fix): look-alikes (same role, nearest place, icon, neighbours; traits saved in step.expect) stored top 5 with the failed check; Chrome's LanguageModel asked in the panel only, answer kept only if its id is a candidate; card, Use <New>, alert text. Choices: a suggestion needs a logic score of 3 or more, else Fix it goes straight to 'show me'; a run's 'Tell my helper' on a can't-find also saves the broken check; old jobs have no traits so they get no suggestion; demo-flow test now expects the new alert text.
- Step 16 task 4 (polish): done and fixed states use a green style (#1b3f31, 10.3:1 on the page colour); the teach line clears on Teach, Run, Fix it and Check my jobs now.
- Step 16 task 5 (README): 'How to test it' step 8 covers No answer, the presses line, and Rename then Check my jobs now then Fix it then Use Answer.

### Step 16 summary
- Three upgrades in `.kiro/specs/proof-and-suggest/` (spec, five tasks, one commit each, all tests green): proof it worked (`success`, wait after run, No answer switch), presses saved (`byHand`), AI suggests the fix (look-alikes, logic pick, Chrome `LanguageModel` pick, suggestion card, Use).
- Not checked in a real Chrome: `LanguageModel` itself (only a fake), the model download from the click, speech, the overlay proof card by eye, a second tab seeing No answer through a real storage event.
- Dist rebuilt; nothing pushed.

## Step 17
- Fixed double period (quotes), rebuilt the done card (green check, big 1 press, Close button, 15 s auto-close), and "Fixed · checked again, OK" under 1 s; tests in `fix-proof-card.test.ts`, all green, dist rebuilt.
- Assumption: spoken text unchanged (still has the success text's own period); the done card has no menu, Space/Escape close it first, then the menu returns.
- The three fixes touch the same lines, so they went in one commit instead of three.

## Step 18: arm ready
- Work is in the worktree ~/hackathons/kiroween-2026-arm (branch arm-upgrades), the only checkout of that branch of the kiroween-2026 repo.
- Task 1: start-arm.sh, find-ports.sh, arm.env.example; arm.env and arm-marks.json gitignored. Choice: --fake python = START_ARM_PYTHON, else .venv, else python3; find-ports prints the unplug hint only when it lists ports.
- Task 2: `ready` command, `--check`, "Check the arm" button, check on connect, morning check (localStorage, default 7:00, only while the page is open), "Needs a fix" tag. Choices: the cup check compares with a start-spot picture saved with the boxes (and each job's own teach mark); a job tagged "Needs a fix" says "I told your helper." only if an optional ntfy topic sent it, else "I couldn't tell your helper. Please tell them." (no way to tell anyone otherwise). build.test.ts now allows the opt-in ntfy URL in the bundle. `--check` on the real arm connects only the follower.
- Task 3: Slow mode switch (on by default, saved), a third of each step's speed (default 10/30 when a step has none), through the speed fraction; first move to the start pose stays at FIRST_MOVE_SPEED in Python. Speed caps untouched.
- Task 4: `picture` and `marks` commands, 'Set up the camera' panel (drag or arrows + Next corner), arm-marks.json (fractions of the picture, gitignored), MARK_* wins for the start spot only, 'I can't see the camera. Set up the camera first.' when no spot. Choice: the fake camera sends a PNG (no image library in the test venv); the real one sends a 480 px JPEG.
- Task 5: `after` picture of the drop-off spot saved at the end of teaching (optional on the skill), `proof` command, done card and 'didn't finish' card (Try again, Tell my helper, Stop). Choices: Try again = a 'back-to-start' step (slow, single pose) put in front of the whole job, so the job's own cup check still stops it before any grab; the spoken line after a run is Engine's 'Done. <job>' plus 'I checked: ...' (not repeated in full); a camera that can't see the drop-off spot gives a plain note, not a 'didn't finish'. Not checked: the arm may hide the drop-off spot from the camera when teaching ends.
- Task 6: the arm done card says '1 press instead of asking someone' (always, since an honest by-hand count is impossible for the arm); no number, no byHand on arm jobs.
- Task 7: README 'First real run' (plug in, find-ports, arm.env, --check, start, camera setup, teach, slow mode, STOP test first) with the honest camera line; old 'Run with the real arm' section shortened.

### Step 18 summary
- Arm helper ready for its first real run: start/find-ports scripts, `ready`/`--check` and morning check with "Needs a fix", slow mode, camera setup panel with a gitignored marks file, proof after a run (after picture, done and didn't-finish cards), README. Spec in `.kiro/specs/arm-ready/`, one commit per task, all tests green, nothing pushed.
- Safety: nothing opens a serial port or imports lerobot in tests; speed caps untouched; checks never send a command; rules added in `.kiro/steering/arm-safety.md`.
- Not checked on the real arm: `--check` against real LeRobot (limits read from `bus.calibration`), the real camera JPEG and boxes, the drop-off spot being visible at the end of teaching, and the start/ports scripts with real ports.

## Step 19: arm-ready fixes
- Spec in `.kiro/specs/arm-ready-fixes/` (bugfix, design, tasks; the earlier round moved to `round-1/`). Worked in the worktree ~/hackathons/kiroween-2026-arm (branch arm-upgrades), the only checkout of that branch. One commit per fix, except 2+3 (same code in `server.py`), tests green before each, nothing pushed.
- 1 Arm step timeout = (largest joint travel of the path / speed) x 1.5 + 10 s, in `safety.ts` `armStepTimeoutMs`, used by Engine and ArmAdapter; I also add a 180-degree ramp allowance at the ramp speed (the current pose is unknown), so it is a little longer than your formula. Screen steps keep 30 s.
- 2 Teaching: `ArmBase.read_leader`/`follow`; the service moves the follower through `clamp_delta`, first move at FIRST_MOVE_SPEED, then the normal cap. 3 While teaching, only `record_stop` and `stop` are accepted (even `record_start` gets the "learning" line).
- 4 `--check` uses `connect(calibrate=False)` (checked in lerobot's `SO101Follower.connect`) and stops on `is_calibrated` false. Note `configure()` still toggles torque, hence the new start-arm.sh line.
- 5 Service `slow` (default on) + `set_slow`; `SLOW_SPEED` = DEFAULT_SPEED/3 in `motion.py` (lower than every cap). The page keeps `slowSkill` too, so timeouts match the real speed; the adapter resends `set_slow` before each run.
- 6 Unreachable arm or a joint past its limit gives every job a failing result ("Needs a fix"). 7 Near-limit only warns ("Heads up:" line, summary stays Ready); wrist_roll and gripper skip it.
- 8 `--check` prints "Details: <error>". 9 `hold()` errors are no longer swallowed; `stop_failed` message, page shows and speaks it.
- 10 `CameraCantOpen` adds the Mac hint; camera calls use `asyncio.to_thread`; commands other than STOP now run in order as tasks so STOP never waits behind a hung camera call, and STOP cancels them. Choice: only the after-picture failure keeps the job (with the note); a failed start picture still gives an error, since no camera means no cup check.
- 11 `menu.scanChoices/endChoices` in the skeleton: the card's buttons are lit, spoken and announced; Space picks, Escape is STOP, the menu scanner waits until Close. Only the "didn't finish" card; the done card is unchanged.
- 12 Try again line. 13 Log says "Checked: the move" / "Stopped before the move. <reason>" (step words, not ids). 14 `MIN_MOVE` = 1 unit of travel on any joint, else "Nothing moved." 15 48 px Slow box; camera messages only in `#cam-status` (the menu announce is no longer used for them).
- Not checked on the real arm: calibration mismatch path with real LeRobot, the Mac camera permission message, the 180-degree ramp allowance versus real timings.

### Step 19 summary
- All 15 fixes done, each with its own test (arm pytest 154, TypeScript all green); P0 tests were written failing first.
- Safety: no serial port, no lerobot import, speed caps unchanged (only a lower SLOW_SPEED added); STOP works in teach, slow, Try again and the card.
- Nothing pushed; stayed on arm-upgrades.

## Step 20: arm motion fixes (first real run)
- Spec in `.kiro/specs/arm-motion/`, one commit per task, tests green before each, nothing pushed. Done on the `arm-upgrades` worktree (`kiroween-2026-arm`), the same repo as `kiroween-2026`.
- Task 1: `clamp_delta` scales the whole move by one factor, so joints arrive together on the straight line (`test_motion_sync.py`).
- Task 2: path holds 6 values, no end grip step for new jobs; `closing_ends` finds finished closing moves (closed by more than 10, then stops) and runs `grip_check` there (`test_gripper_path.py`). Old 5-value jobs and the grip step still run. Choice: the check reads the follower right after the point is reached, as the old grip step did.
- Task 3: `params.times` (seconds since teaching started); a timed run counts ticks, so a fast test tick replays quickly; a pause in the job takes its time; a capped segment shifts the rest later; `speed` if present is an extra cap; timeouts include the ramp allowance and each segment at least as long as the caps allow; the engine asks the adapter `isSlow()` (`test_taught_pace.py`, `arm-timeout.test.ts`).
- Task 4: teaching already followed the leader every tick through `clamp_delta`; the new cap makes it keep up (`test_teach_follow.py`). Committed after task 5 because its 60 deg/s hand needs the 120 cap.
- Task 5: caps 120 / 100 / 20 / 30, SLOW 10 deg/s; `arm-safety.md`, `safety.ts` mirrors, README and cap tests updated.
- Pre-existing, not touched: `test_ready.py::test_cli_check_fake_prints_lines_and_ready` fails here because the local gitignored `arm-marks.json` (real marks) is read; it passes without that file.

### Step 20 summary
- Joints move together, the gripper is recorded and replayed (grabbed-air check kept), runs follow the taught pace (slow = 3x), teaching keeps up with the leader.
- New caps 120 / 100 / 20 / 30 deg/s in `motion.py`, `safety.ts`, `arm-safety.md`; all tests green except the one pre-existing marks-file failure; fake arm only, nothing moved a real arm.
- Not checked on the real arm: the gripper settling before the grab check, the real speed of a taught pace, and how the 120 cap feels.

## Step 21: review fixes for step 20
- 1 Grabbed-air check compares the reading with the commanded closed value (within 1.0 = air); the old grip step keeps target 0 (`test_grip_target.py`). 2 `_settle`: two reads 50 ms apart within 0.5, 300 ms at most, STOP cancels it (`test_grip_settle.py`).
- 3 Timed replay follows `time.monotonic()` per segment through `clamp_delta`; the per-tick cap stays `speed x TICK_S`. Choice: a service tick shorter than TICK_S (tests) counts each tick as TICK_S of virtual time, so the fast tests stay fast (`test_wall_clock.py`).
- P2 `_is_pose` uses `isfinite`, times at most 600 s, a leader read error holds, ends teaching and says "I lost the leader arm. Stop teaching and try again." (`test_pose_limits.py`).
- Test fix: `ARM_MARKS_FILE` env overrides the marks path; `test_cli_check_fake_prints_lines_and_ready` uses a temp file.

### Step 21 summary
- Grab check uses the commanded value after the gripper settles; replay follows the clock; P2 and the marks-file test are done.
- Each fix has its own failing-first test and commit; arm pytest 184 green, caps unchanged, fake arm only.
- Not checked on the real arm: the 300 ms settle window and replay timing with real serial delays.

## Step 22
- Task 11: teach steps follow `time.monotonic()` (dt capped 0.1 s) through `clamp_delta(..., dt)`; caps unchanged. Choice: a service tick under TICK_S counts as TICK_S (fast tests), like replay. The real follower still trims each send to 4 deg (LeRobot), which can still slow it on a 0.1 s stall.
- Task 12: first move ends at 3 deg/units from the leader or after start-distance / FIRST_MOVE_SPEED seconds.
- Work was done in the worktree ~/hackathons/kiroween-2026-arm (where branch arm-upgrades lives; the main checkout is on main). Not checked on the real arm. Summary: both fixes failing-test-first, one commit each, arm pytest 186 green, TypeScript tests run, never pushed.

## Step 23
- Task 13: after the ramped first move, teaching sends the leader's pose straight to the follower at 60 ticks/s (TEACH_PERIOD, teleoperate's fps), one leader read and one send per tick, no app-side clamp. Choice: skipped teleoperate's per-tick follower read (it is only for display there). `test_teach_caps.py` now checks the first move only.
- Task 14: `so101.py` creates the follower without `max_relative_target`; the MAX_RELATIVE_TARGET constants stay in `motion.py` (tests pin them) but are unused.
- Task 15: a timed run reads the follower once (the start), then schedules on commanded positions; no read per tick.
- Task 16: no Slow checkbox or note on arm.html; service `slow` defaults off, `set_slow` stays; the adapter treats "never set" as not slow. Choice: the Try again back-to-start step carries speed 1/6 (20 deg/s) since slowSkill no longer slows it.
- Task 17: arm-safety.md and the arm README say teleoperate-style teaching and no Slow mode. Not checked on the real arm.

### Step 23 summary
- Teaching copies the leader like lerobot-teleoperate after the first move; follower has no max_relative_target; runs stay capped at 120 deg/s through clamp_delta.
- Slow mode is off the page (service keeps set_slow); one commit per task, tests written first, arm pytest and `npm test` green, never pushed, fake arm only.
- Not checked on the real arm: how the direct copy feels and whether the first move ends smoothly into it.

- Step 24: first move of teaching ends only within 3 of the leader (no time end), chases at JOINT_MAX_SPEED after 1.5 s via clamp_delta; test_teach_first_move.py replaced. Ran in kiroween-2026-arm (the workspace on branch arm-upgrades).

- Step 25: the job's start-spot picture is taken at record_start (not record_stop) so pick-and-place jobs check with the object on its start spot; if that picture fails, teaching runs and record_stop reports the camera error (test_start_picture.py).
- Ran in kiroween-2026-arm (branch arm-upgrades), the workspace; not in kiroween-2026. Committed, not pushed. Fake arm only.
- Not checked on the real arm: a real pick-and-place after this fix.

## Step 26
- Task 1: spec in `.kiro/specs/arm-page/` (requirements, design, tasks) with the approved `mock.html`.
- Task 2: shared top bar on both pages with Demo and Live arm tabs, `aria-current="page"` on the current one (`topbar-tabs.test.ts`). Quiet text colour darkened to #46453f for AAA.
- Task 3: arm.html is the two-column layout with fixed sizes (hero 400 px, result slot 176 px, fixed message lines); stacks under 900 px. Choice: the one gradient allowed is the scrim under the hero text (test updated).
- Task 4: hero shows the latest `picture` snapshot with the boxes (`arm-hero.ts`), refreshes every 3 s only when idle; dark "I can't see the camera." panel otherwise. Choice: the picture is shown whole (centered, not cropped) so box fractions land right.
- Task 5: snapshot (2 s limit) just before and after a run; Before/After crops are done with CSS sizes from `cropStyle` (no canvas). STOP during the first snapshot means the run never starts.
- Task 6: optional `Skill.thumb` (JPEG data URL under 20000 chars, validated); made from the snapshot taken when teaching starts, cropped to the start box on a canvas; Jobs rows show thumb, ARM and "Needs a fix". Not seen in a real browser: the canvas path (jsdom has none, so the tests inject the maker).
- Task 7: "Mark the spots" is a dialog under the top bar (Close returns focus; Escape stays STOP, it does not close it); picture area keeps the camera's aspect ratio.
- Task 8: a11y test covers scanning on the new layout, one live region (`.sio-live`; the check status is no longer a live region), alt text, reduced motion, 48 px targets, AAA contrast for text. STOP red with white text stays at its design colour (about 6.6:1, not AAA).
- Ran in kiroween-2026-arm (branch arm-upgrades, the workspace) because that is where the branch and the mock live; the main checkout was untouched. No arm service code changed. Not looked at in a real browser.

### Step 26 summary
- Live arm page redesigned to the mock: shared top bar, two columns, camera hero, before/after result card, job thumbnails, Mark the spots dialog.
- One commit per task with tests first-or-with; `npm test` green, fake arm only, never pushed.
- Not checked: how it looks in a real browser and with the real camera (the thumbnail canvas path especially).
- Step 27: the "Read safety note" button in the arm page's Jobs panel still reads the full safety line aloud; only the repeated paragraph was removed.

### Step 27 summary
- Arm page polish: dashed Before/After placeholder in the empty result slot, done card stays until Close or the next run, safety paragraph only in the footer.
- Three commits, each with its failing test first (arm-slot-empty, arm-done-stays, arm-jobs-safety); `npm test` green, fake arm only, not pushed.
- Not checked: the placeholder's look in a real browser.
- Step 28: worked in the `kiroween-2026-arm` worktree (it holds branch arm-upgrades). Picture 1280 px/q85, hero cover math, "open in another tab" message, "Checking the arm…" shown at connect; fake arm only, not pushed, motion code and caps untouched. The older tab stays quiet (only STOP still goes out) until reloaded.
- Step 29: demo job is now "Bring my medicine"; arm page and service say "the medicine bottle" and "the tray" (Drop-off spot button unchanged); tests updated, TS and pytest green, fake arm only.
- Assumption: kept the verbatim honest line "The object goes on its mark." (product.md); worked in the `kiroween-2026-arm` worktree (holds arm-upgrades).
- Committed on arm-upgrades with the tech.md trailer, not pushed.
- Step 30: camera stays open (LatestFrame thread, newest frame, closed at shutdown); hero refreshes every 150 ms when idle (3 s under reduced motion), one request at a time; motion code and caps untouched. Worked in the `kiroween-2026-arm` worktree (holds arm-upgrades). Not checked: real webcam speed.
- Step 31: work done in the `kiroween-2026-arm` worktree, the only place `arm-upgrades` is checked out (main worktree `kiroween-2026` is on main).
- Step 31: "picture" now answers while teaching/running (off the loop, own task so a slow camera never delays record_stop); hero refreshes during teach/run, pauses only while the Mark the spots dialog is open.
- Step 31 summary: 2 commits on arm-upgrades, tests first (red, then green); pytest 208 and vitest all green. Motion code, caps, sampler and run code untouched.
- Step 32: picture failures now answer "picture_error" (not "error"); adapter picture() accepts only that, so a camera hiccup no longer fails a pending teach or run.
- Step 32 summary: one commit on arm-upgrades, tests first (red, then green), not pushed.
- pytest 211 and vitest (per workspace) all green; motion code, caps, sampler and run code untouched.
- Step 33.1: grip_check is a miss only at reading <= 0 + GRIP_SHUT_TOLERANCE (5); the commanded value no longer matters.
- Step 33.3: set_marks answers "error" on a camera failure (it is only sent while idle); "picture_error" stays for "picture".
- Step 33.2: hero chip shows live state (dot tone green/red/amber + text); quiet 2 s check skips tags; full chip text is announced in the page live region and set as the chip title. Done also needs the tray proof not to fail (else the failed card shows).
- Step 33 summary: 3 commits on arm-upgrades (grip miss, live chip, set_marks "error"), tests first, not pushed.
- Work was done in the arm-upgrades worktree ~/hackathons/kiroween-2026-arm (same repo as kiroween-2026; main there has no arm-page spec). pytest 213 and vitest all green; motion code, caps, sampler untouched.

- Step 34: worked in the `kiroween-2026-arm` worktree (the only place `arm-upgrades` is checked out; `kiroween-2026` is on main).
Step 34: hero state chip is `width: fit-content` up to `min(22rem, 100vw - 80px)`; the quiet 2 s check now clears a job's "Needs a fix" tag when that job passes (never adds it).
Two commits on arm-upgrades (chip width, stale tag), tests green (251 web), tasks 25-26 ticked. No arm service code touched.

- Step 35: worked in the `kiroween-2026-arm` worktree (the only place `arm-upgrades` is checked out). Refusal text uses `--refuse: #8a1c15` (AAA on white); the text lives in the existing `#status` live region, the card has no live region of its own.
Step 35: pressing a "Needs a fix" job shows a fixed-size red refusal card (✕, "Can't run <job>", reason, hint, current start-spot crop) and speaks "Can't run <job>. <reason>".
"I told your helper." only appears when sent; the card closes on Close, a new run, or when the check passes. Web page only, no arm code touched.
Tests: 258 web green (new `arm-refusal.test.ts`); task 27 ticked; committed on arm-upgrades.
- Step 36: worked in the kiroween-2026-arm worktree (only place arm-upgrades is checked out).
Step 36: the "Can't run" card has one "Start spot now" tile (start box grown 3x, clamped, mint dashed outline), no After tile; done and didn't-finish cards untouched.
Tests: 262 web green (new `arm-refusal-tile.test.ts`); task 28 ticked; committed on arm-upgrades, not pushed. No test hung.

Step 39: "the tray" -> "the drop-off spot" in arm page, service, README and tests; chip now "is at the drop-off spot".
Worked in the arm-upgrades worktree (~/hackathons/kiroween-2026-arm), since that branch is checked out there. Run vitest per workspace (root run fails on paths).
Web 262, skeleton 75, screen 57, arm pytest 213 pass.
Step 40: hero subtitle restored to the short "...to the tray..." sentence (fits the hero); other drop-off spot wording kept; test added in arm-page-layout.test.ts.
Committed on arm-upgrades in the worktree ~/hackathons/kiroween-2026-arm.
Web 263 pass.

Step 41: agents are JSON in .kiro/agents/ (CLI V3 fields: tools, permissions.rules, resources, includeMcpJson). Not used (legacy/unsupported in V3): toolsSettings, allowedTools, toolAliases. Kiro can't scope `write` by path except through permissions.rules, so reviewers are allowed `.kiro/reports/**` and denied code paths.
Step 41: ports 5173 (vite from the arm worktree) and 8765 (an arm service not started with --fake) were taken by other processes, so I ran vite on 5176 and did NOT start or touch the service. The auditor saw the arm page without a service (the origin check refuses 5176). Run the captain again with free ports to test STOP on the arm page.
Step 41: release-captain ran headless once: Playwright MCP and all three subagents worked, no hang. Reports committed as written (a11y: arm page sliders/checkbox under 44px; arm-safety: 120 deg/s teaching chase not mentioned in arm-safety.md; adapters pass). Fixing them is the next step. Web 263, skeleton 75, screen 57 green.

- Step 42: Settings controls now 48 px on the arm page (also before the arm connects, since controls only move into Settings once connected); "Teaching chase" bullet in arm-safety.md; reviewer marks "Allowed by arm-safety.md".
- Re-ran release-captain against our own vite on :5176 (:5173 serves another worktree, :8765 is not ours, left alone); the auditor's first page load tried ws 8765 and got 403, no command sent. Still open from the new reports: Space swallowed on checkbox/STOP (`typesSpace`), `ready.py:76-78` start-spot decode message, extra live regions.
- Step 42 summary: 3 commits (sizes, steering/agent, sizes before connect) plus reports commit; web tests 266 green; arm code untouched.

- Step 43: apps/home-switch (action `call`, webhook adapter), in workspaces. check() uses HEAD (a GET could trigger the device); any reply counts as reachable. Failures in run() throw Error(plain reason); STOP throws "Stopped.". Params carry an optional `device` ("the lamp") for the spoken reasons. Token/host list: gitignored apps/home-switch/home-switch.local.json (example file beside it).
- Not done on purpose: `call` is not in the owners map in skeleton/src/routing-adapter.ts (skeleton/src is off limits). Needed only for mixed jobs; a single-adapter job works without it.
- Step 43 summary: home-switch built from new-adapter.sh, tests written first (failed 9, then green). home-switch 11 tests; full npm test 75+26+57+266+11+144+11 green. skeleton/src untouched, nothing committed.

- Step 44: reviewed home-switch. One fix, test first: fetch now uses redirect:'manual', so a reply can't send a call past the allowed-host list. Everything else matched ADAPTER.md; skeleton/src diff empty. Spec written after the fact in .kiro/specs/home-switch/. README: layout row, real-arm paragraph, Mark the spots; the calibration "setup screen isn't built yet" line is the switch-speed setup, left as is. No test hung.
- Step 44 summary: 2 commits (adapter, spec+README+NOTES), not pushed, on main.
- Step 44 summary: home-switch 12 tests green, other workspaces green (75+26+57+266+144+11 before the fix, unchanged).

### Step 45
- Fixed the five report findings (Space on native controls, unreadable start spot, one aria-live region, lerobot-safe import guard test, `call` owner), each its own commit with tests first. Space on any button, select or summary now activates it instead of the switch (I changed the old "space is the switch on a button" test to match).
- The last release-captain run audited http://localhost:5173, which serves the other worktree (`kiroween-2026-arm`), not this branch, so its a11y findings (two live regions, small sliders) and the `--tick` arm-safety finding are about that older code. Port 8765 stayed untouched. Next: re-run with the auditor pointed at a dev server started from this repo.
- Full suites green: skeleton 79, web 269, arm-helper 214 pytest. No test hung.

### Step 47
- Committed the reports ("Release check at 79dc993"); `.playwright-mcp/` is gitignored; Demo page switches are full-row 48 px labels (`demo-switch-size.test.ts`, failing first); "one live region per document" is in `accessibility.md` and the auditor counts per document.
- The first-move note stays the open question at the top of NOTES.md; code untouched. No test hung; full `npm test` passed in under 100 s (`timeout` doesn't exist on this Mac, so I polled instead).
- Committed with the tech.md trailer on main, not pushed. `apps/chrome-extension/.DS_Store` is left untracked.

### Step 48
- Missing Done card on the real arm: not reproduced, no guess-fix; ruled-out list and 4 open leads in `.kiro/specs/real-done-card/bugfix.md`. **Mistake:** my first test runs saved marks to the real `apps/arm-helper/arm-marks.json`; I deleted that test file, so redo "Mark the spots" before the next real run (the test now uses a temp file).
- Step 48 summary: added test-only `--slow-camera`/`--camera-fails` fake (`SlowFakeCamera`) and a full Space→Done test against the real service in fake mode (`web/src/arm-real-done.test.ts`, about 30 s, never port 8765).
- Step 48 summary: slow camera (0.3/1/2 s) and failures over the run end, the after picture and proof all still show Done; motion, caps, sampler and replay timing untouched.
- Step 48 summary: all green (skeleton 79, web 272, arm-helper pytest 222 and others); `ws` added as a root devDependency for the test; committed on main, not pushed.

### Step 49
- Agent permissions: current docs (kiro.dev/docs/custom-agents/configuration-reference) say `permissions.rules` replaces `toolsSettings` (ignored by CLI V3) and subagents are `subagent/<name>` in `tools` plus a `subagent` capability rule; our files already used both. Test needs `--agent-engine v3 --trust-workspace` (plain `--agent` gave "Mode 'a11y-auditor' not found").
- Real run: the a11y-auditor refuses in its prompt, not by permission, so I tested with a temp copy with a permissive prompt (deleted after). With `--trust-all-tools`, a deny rule blocks: `Blocked by a permission rule (deny fs_write matching "**"); the user did not reject it. Source: agent-profile.` and for shell `Blocked by a permission rule (deny shell matching "*")...`. An allow-only list does NOT restrict (README.md was written by `shell`, and by `write` where no deny matched), so every agent now ends with deny `**`/`*` with `exclude` = its allowed list; checked: .kiro/reports/ writable, README.md and other paths blocked, `git log` runs, `echo >> README.md` blocked.
- Step 49 summary: Space fixes (menu + setup), home-switch hardening, .DS_Store ignored, agent permissions narrowed and Playwright MCP pinned to 0.0.86 (version found in the local npx cache); each in its own commit with the tech.md trailer, not pushed.
- Step 49 summary: tests first for 1, 2 (kept as a guard: commit 1 already fixed it, so it passed at once; setupKey now prevents on its own too) and 5. Skeleton 80, web 273, home-switch 15, arm-helper pytest 222, all green; no test hung; motion, caps, sampler, replay timing untouched.

### Step 50
- Role team (`.kiro/specs/role-team/`): lead, designer, builder, tester, accessibility-checker, arm-safety, red-team, release-captain (wrapper around lead in check mode). Docs re-read: permissions.rules plus `subagent/<name>` in tools; format as step 49 (allow rules, trailing deny with `exclude`). `.kiro/steering` named no old agents, so unchanged.
- Refusals with `--agent-engine v3 --trust-workspace --trust-all-tools`: the real agents refuse in their prompts ("My role limits me to files under `.kiro/specs/`", "In this role I only write `.kiro/reports/red-team.md`", tester: "README.md is neither [test files nor `.kiro/reports/tests.md`]"), README.md unchanged (`git diff --quiet` ok). Permission layer, tested with temp copies with a permissive prompt (deleted): designer, tester, red-team: `Blocked by a permission rule (deny fs_write matching "**"); the user did not reject it. Source: agent-profile.`; shell: `Blocked by a permission rule (deny shell matching "*"); ... Triggered by: "ls README.md".`; builder `git commit --dry-run`: `Blocked by a permission rule (deny shell matching "*"); the user did not reject it. Source: agent-profile.` (HEAD unchanged; the catch-all fired, so the `git commit*` rule itself is untested).
- Choices: a subagent is also checked against its parent's rules, so a `**` write deny on lead blocked designer (probe); lead now denies only skeleton/src, .kiro/agents, .kiro/steering and "no app code" is a prompt rule. Builder is denied all test files by glob (Kiro can't know "tests it wrote for this request"), so tester owns tests. Lead as a subagent of release-captain (nesting) is untested; I did not run the lead on a real request.
- Step 50 summary: 4 agents renamed/new files, release-captain rewired, README table, spec; no app code touched.
- Step 50 summary: all suites green (`npm test`, arm pytest); no test hung.
- Step 50 summary: committed on main with the tech.md trailer, not pushed.

### Step 51
- Choice: the morning check is one daily alarm for all jobs, so "cancel the alarm for it" means: clear it when the last job is deleted (it comes back when a job is saved). Switch menu lists the jobs first, then one "Delete <name>" each; the ask puts "Keep it" first. Three old tests that counted menu items were updated for the Delete items.
- Step 51 summary: Delete with an in-panel/in-menu ask, `delete-job` in the worker (job, check, alarm; refused while busy); `plainReason` (plain-reason.ts) used by TabAdapter, job card, overlay, panel lines, notifications; raw text only in console.warn.
- Step 51 summary: tests first (plain-reason, plain-reason-places, delete-job, delete-job-switch), all suites green, no hang, dist rebuilt; committed on main with the tech.md trailer, not pushed.

### Step 52
- Teach panel is two moments (`.kiro/specs/teach-panel/`): recording (dot, steps, Done, Cancel; Jobs/Settings/Switch hidden) then naming (name focused, steps with "(final step)", Save, closed "More options" with the Final boxes and success text). Final boxes now live in `#steps-final`; announcements use `#teach-msg`. The recording view's Cancel is `#cancel-rec` and clicks `#cancel`. Choice: recording keeps going in the worker after Done (so success text is still captured), the STOP section stays visible.
- Tests: new `teach-panel.test.ts` (failing first). Updated for the old layout: `final-steps.test.ts`, `fix-final-default.test.ts` (checkbox selector, Done before Save), `teach.test.ts` (step selector, Done before Save). All suites green, no hang, dist rebuilt.
- Step 52 summary: committed on main with the tech.md trailer, not pushed.

### Step 53
- Choices: a text field's name falls back to placeholder, then its name attribute ("search_query" → "Search query"); typing commits on Enter, blur, change, before any other click, and when teaching ends; an unnamed click is spoken after 1.5 s unless typing or Enter follows, and is silent right after Enter. Link names are stored without duration/views tails (`cleanLinkName`); replay matches exact first, then cleaned. Spec: `.kiro/specs/youtube-teach/`.
- Step 53 summary: new `submit` action (Enter in a field; replay = `requestSubmit` or Enter keys), merge of same-element presses within 1.5 s, README Done-card line reworded.
- Step 53 summary: failing tests first (screen-helper and chrome-extension `youtube-teach.test.ts`), all suites green, no hang, extension built; committed on main with the tech.md trailer, not pushed.
### Step 54
- Added `.github/workflows/pages.yml` (build web, deploy to Pages) and a README "Try it" line; arm.html with no service now says "The arm isn't connected here. This is the live demo." (status bar shows recordings after a failed check).
- Checked built site with `vite preview` on 5199 and stubbed WebSocket: Demo and Studio load, no page errors. Pages must be enabled (Source: GitHub Actions) in repo settings; the URL assumes repo `show-it-once`.
- Tests green; committed on main with tech.md trailer, not pushed.

### Step 55
- Choice: a text step now saves `key` (name attribute, then id); replay matches role+name, then key, then the single visible text field with the same placeholder first word. Combobox/searchbox inputs count as text fields. Spec: `.kiro/specs/field-match/`.
- Step 55 summary: failing `field-match.test.ts` first, `recorder-type.test.ts` expects the new `key`; all suites green, extension built.
- Step 55 summary: committed on main with the tech.md trailer, not pushed.

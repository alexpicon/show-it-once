# Morning checklist

**Works (fake/automated):** all tests pass: skeleton 30, screen-helper 35, arm-helper 9 vitest + 49 pytest, web 27. `npm run dev -w web` serves the live link (HTTP 200 on :5173). Arm service runs with `--fake`.

**Untested on real hardware / by a human:**
- `so101.py` and `hiwonder_camera.py` never ran on the real arm or camera. Speed/joint caps are placeholders.
- Foot pedals (Space / Escape) not tried.
- Browser checks for accessibility: contrast, focus ring, screen reader, real speech, clip playback.
- Arm clips in `web/` are ffmpeg placeholders, not real recordings. Nothing deployed.

**Alex next:**
1. Review the diff, then make the first commit (nothing is committed yet).
2. Test the arm with the leader arm in a safe setup; set `ARM_PORT` and mark region; tune caps in `safety.ts` and `ARM_MAX_SPEED`.
3. Record real clips for the 3 arm jobs and replace the placeholders; then deploy `web/`.
4. Known gap: "I missed it." isn't spoken by the Engine (shows as "Step N failed.").

---


## Step 0 (setup)
- Hooks use Kiro v1 JSON (.kiro/hooks/*.json, scripts in .kiro/hooks/scripts/); secrets scan is a PreToolUse hook on shell calls containing `git commit` (Kiro has no pre-commit trigger). UI-review hook matches .html/.css and ts under ui/ or page(s)/.
- Workspaces use `vitest run --passWithNoTests`; `check:adapters` script in each adapter/skeleton workspace is what hook (b) calls (runs tests matching "skill-format").
- Done: git init (no commits), .gitignore, MIT LICENSE, 3 steering files, 4 hooks, workspaces + npm install.

## Step 1 (specs)
- Wrote 4 specs in `.kiro/specs/{skeleton,screen-helper,arm-helper,live-link}/` (requirements, design, tasks; 8 tasks each, with tests named).
- Assumed: skeleton clamps speed (`MAX_SPEED`); arm service also enforces a hard physical cap and instant halt. Screen helper fails on duplicate matches instead of guessing.
- Assumed: live link uses a same-origin iframe, `RecordedArmAdapter` and placeholder clips. Chrome extension left out of specs (stretch).

## Step 2 (skeleton)
- Implemented all 8 skeleton tasks in `skeleton/src/` (skill, adapter+FakeAdapter, safety, scanner, speech, engine, menu+css); 30 tests pass (`npm test -w skeleton`), all tasks ticked.
- Assumed: `Engine` class (one per adapter) holds run/STOP state, `runSkill` is a thin wrapper; `MAX_SPEED`=0.5 and timeouts (5s check, 30s run, 3s stop) are placeholders in `safety.ts`; added `jsdom` as a root devDependency for menu tests.
- Manual accessibility checklist for menu (contrast, focus ring, screen reader) is still to be done by a human; automated tests only cover roles, aria-live, keys, CSS rules.

## Step 2 (screen helper)
- Implemented all 8 screen-helper tasks in `apps/screen-helper/src/` (a11y, recorder, adapter, 3 demo pages + css, index); 35 tests pass (`npm test -w apps/screen-helper`), all tasks ticked.
- Assumed: adapter imports skeleton by relative path (`../../../skeleton/src`); jsdom has no layout, so visibility ignores size (hidden attr, aria-hidden, display/visibility only); page status text comes from `data-status` attributes; teach mode is `adapter.startTeaching()` then `record()`.
- Contrast is checked by computed ratios in `pages-a11y.test.ts`; a human still needs to check the pages in a browser (focus ring, screen reader).

## Step 2 (arm helper)
- Implemented all 8 arm-helper tasks (`service/` Python, `src/` adapter); 49 pytest + 9 vitest pass (`apps/arm-helper/.venv/bin/python -m pytest`, `npm test -w apps/arm-helper`), all tasks ticked. Hardware (`so101.py`, `hiwonder_camera.py`) is written, never run.
- Assumed: the LeRobot venv has no websockets/pytest, so I made a local gitignored `apps/arm-helper/.venv` (pip install websockets pytest pytest-asyncio); service is pure Python (no numpy). Added a `recorded` out-message (steps) and `adapter.startTeaching()` then `record()`; a move step holds a 5-joint `path`, a `grip` step has `close: true`; units/caps (`ARM_MAX_SPEED`=30/s) are placeholders.
- Known gap: the skeleton Engine turns an adapter `run` failure into "Step N failed." so "I missed it." is only in the service/adapter error, not spoken; fix in skeleton later if wanted.

## Step 2 (live link)
- Implemented all 8 live-link tasks in `web/` (app, recorded arm adapter, clip player, log view, demo frame, store, 3 arm skills + logs, ffmpeg-generated placeholder clips); 27 tests pass (`npm test -w web`), all tasks ticked.
- Assumed: demo pages are inlined from screen-helper HTML via `?raw` into a same-origin iframe; "hide" removes the button (reason is "I can't find Join."); screen steps carry `params.page`; arm logs live in `src/skills/arm-logs.json`; only the press-the-clock recording has the failed check, so no successful clock run ships; build test builds to a temp dir.
- Manual accessibility checklist (contrast, focus ring, screen reader, real speech, clip playback in a browser) still needs a human; nothing was deployed.

## Step 3 (finish up)
- All workspace tests pass with no fixes needed; `npm run dev -w web` verified (HTTP 200).
- Wrote README.md and the Morning checklist at the top of NOTES.md.
- Assumed: dev server port is Vite's default 5173; README lists ffmpeg only as a placeholder-clip tool.

## Step 4 (arm-ready fixes)
- All 11 fixes landed per `.kiro/specs/arm-ready-fixes/` (all tasks ticked); every workspace test passes (70 pytest, skeleton 36, arm 10, screen 36, web 34). Hardware paths (`so101.py`, `hiwonder_camera.py`) are tested only with stubbed lerobot/cv2, never run.
- Assumed: the origin check also admits clients with no Origin header (not browsers: tests, local scripts); gripper caps are 30 units/s and 8 units per send; STOP stays the Escape key on the page, so it only works when the page is focused; live page is `web/arm.html`, taught arm jobs stored in localStorage key `sio.arm.live.v1`; `select` elements also pass Space to the switch.
- Changed behavior: step `speed` values must be 0..1 fractions (anything else is rejected); engine step timeouts now speak "This step took too long." (no step ids).

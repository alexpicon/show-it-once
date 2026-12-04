# Show It Once

**Try it:** https://alexpicon.github.io/show-it-once/ (no login, no arm needed)

This is my entry for Kiroween 2026, Skeleton Crew track.

Someone shows a task once, and a person who can't use their hands runs it forever with one button. A caregiver moves my robot arm through a job one time, gives it a name, and it shows up on a menu. The menu lights up choices one at a time and reads each one out loud. The user hits a single switch when the right one lights up, and the arm does it.

It's for people with limited hand use (ALS, spinal cord injury, CP, MS) and the people who help them. Switch scanning already exists on phones. What I couldn't find was a way to teach a real robot a new job in about 10 seconds and hand it straight to the person who needs it. So I built that.

The part I care about most is the skeleton. It's one skill format and one engine (menu, scanning, speech, check, replay, safety) that drives both a real arm and tasks on a screen. Take the skeleton out and both apps break. The arm app and the screen app only write adapters.

## The honest lines

I'd rather you hear these from me first.

- The arm replays the exact move. It can't really see. The object goes on its mark.
- The camera check is not a safety system for people. Keep your hands out of the reach.
- STOP only works when the page is focused. Keep a hand on the power switch for the first runs.
- If a check fails, it stops and says why in plain words. It never guesses.

## Layout

npm workspaces monorepo, TypeScript + Vite, plain DOM. No UI framework.

| Folder | What it is |
|---|---|
| `skeleton/` | The shared skill JSON format, switch menu and scanner, speech, check/replay engine, and safety rules. Adapters implement `record()`, `check(step)`, `run(step)`, `stop()` and nothing else. |
| `apps/arm-helper/` | App 1. The SO-101 adapter (TS) plus a Python websocket service (`service/`) with the camera and grip checks. |
| `apps/screen-helper/` | App 2. Teaches by role + accessible name, checks before each click, and has three demo pages. |
| `apps/help-chime/` | App 3, built from the scaffold. One action, `alert`: a loud tone and "I need help". Says "I can't play sound" if audio isn't there. |
| `apps/home-switch/` | Built by the adapter-builder agent. One action, `call`: sends a web request to a smart-home device, checks it first, stops it on STOP. Tokens stay in a gitignored local file. |
| `web/` | The live link. The menu (space bar = switch, Escape = STOP), the screen demos, and the arm skills as recorded clips with step and check logs. |

## Mixed jobs

One job can mix adapters. A `RoutingAdapter` in the skeleton sends each step to the adapter that owns its action (the arm does `move` and `grip`, the screen does `click`, the chime does `alert`) and the Engine doesn't change. STOP reaches every adapter, even if one throws. On the live link, "Call for help" runs the screen steps (Call Mom, Join) first, then the recorded arm presses the call button, with one step and check log. If Join is hidden, the job stops and says why before the arm moves.

The switch setup math is in `skeleton/src/calibration.ts`: it takes how long your presses take and gives a scan time, never shorter than your median press plus a margin. The setup screen isn't built yet.

## Build your own adapter

`skeleton/ADAPTER.md` is one page: the 4 methods, the skill format, how `check()` gives a reason in plain words, and a tiny example. In Kiro, run `/new-adapter` in Kiro chat (or `.kiro/hooks/scripts/new-adapter.sh <name> [action]`). It makes `apps/<name>/` with an adapter, a skill-format test and a `package.json`, and adds it to the workspaces. The help chime is the first one made that way.

## Install the extension

The screen helper is also a Chrome extension (Manifest V3) that works on real websites. Other switch shortcuts replay blindly. Ours finds each button by its role and name, checks every step, and says out loud what went wrong.

1. Download the repo and build the extension: `git clone` it (or download the ZIP), then `npm install && npm run build -w @show-it-once/chrome-extension`. This makes `apps/chrome-extension/dist`.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** (top right).
3. Press **Load unpacked** and pick the folder `apps/chrome-extension/dist`. Pin the clock-hand icon. Pressing it opens the side panel.

### How to test it (2 minutes)

1. Run `npm run pages -w @show-it-once/screen-helper` and open http://localhost:5174/video-call.html. Open the side panel and press **Teach a job**.
2. (If the page was already open when you installed the extension, that is fine: pressing **Teach a job** adds the helper to it. If it says it can't record, reload the page.) On the page, press **Join**. The panel lists "Pressed Join". Type a name, leave "Taught by" as "a helper", press **Save**.
3. Turn on **Switch mode**. A scanning menu appears over the page. Press **Space**: the job is read out loud as it lights up. Press **Space** again to run it. Press **Space** or **Escape** while it runs and it stops at once.
4. Tick **Rename** on the page (Join becomes Answer) and run the job again. It stops and says "I can't find Join." The menu offers **Try again**, **Skip this step** (not on the last step) and **Tell my helper**.
5. Untick **Rename**, tick **Redesign** (the round buttons move, the names stay) and run it: it still passes. In **Settings**, turn on **Compare: replay by spot**, run again, and see a replay that remembers where you clicked miss while ours finds the button.
6. Jobs that look after themselves. Teach "Join" again (the last step is ticked **Final step** for you), then tick **Rename** on the page (the two switches are saved in the browser and every open copy of the page follows, including the background copy the check opens). Press **Check my jobs now** in the side panel. The job says "Broken since today 7:00 · I can't find Join." (with the real time), Chrome shows "Join the call broke: I can't find Join. Fix it?" (and your phone does if you set an ntfy topic), and in Switch mode the job has a quiet "Needs a fix" tag. If you pick it, it says "This one needs a fix. I told your helper." and does not run. In the panel press **Fix it**: it says "Show me Join again". Press **Answer** on the page. The panel shows "Fixed · took n s" and the job passes again. The morning check is a rehearsal in a background tab: it presses the safe steps and only looks for the final step, never presses it. It runs every day at 7:00 (change it in Settings).
7. Try a real site: teach "Search" on any search box. Passwords are never recorded ("I don't record passwords.").
8. Proof, presses and a suggested fix (2 minutes). In **Settings** set **Wait for the proof, seconds** to 10 (the demo page answers at once, and this keeps the "No answer" case short). Untick every switch on the page, press **Teach a job**, press **Join**, and look at the panel: "Success looks like: the page says Joined call with Mom." (you can edit it or press **None**). Save it as "Call Mom". The job card says "Saves about N presses each time (1 press instead of N)." Turn on **Switch mode** and run it: the card says "Done: Call Mom. I checked: the page says Joined call with Mom." and "1 press. By hand: about N presses." Now tick **No answer** on the page and run it again: Join stays on "Ringing her tablet…", and after 10 s it says "Call Mom didn't finish. The page still doesn't say Joined call with Mom." with **Try again**, **Tell my helper** and **Stop**. Untick **No answer**, tick **Rename**, press **Check my jobs now**, then **Fix it**: the panel says "Join is gone. I think Answer is the same button." with the reasons and "Best guess" (or "Suggested by Chrome's built-in AI, on this computer" when Chrome has it). Nothing is pressed yet. Press **Use Answer**: the panel turns green with "Fixed · took n s".

**How "presses saved" is counted.** The number is "about", not exact. It estimates a person using one switch with step scanning, who moves focus one control at a time. For each click step it counts the target's place in the page's focus order (1-based, only visible, usable controls that can take focus) plus 1 to select it. For each typing step it counts, per character, a row-column scanning QWERTY keyboard (three letter rows, then a row with space and the digits): row position + 1, then column position + 1. Opening the start page is not counted. It is counted from the real page while you teach, and refreshed after each successful run. Running the job always costs 1 press.

Limits: it works on normal web pages, not `chrome://` pages, not inside iframes, and not inside closed shadow DOM. It can't see pictures, only names.

## Run it

```
npm install
npm test                 # all workspaces
npm run dev -w web       # live link at http://localhost:5173
npm run build -w web
```

`npm test` runs the TypeScript tests. The arm service tests are Python, so run those separately (below).

### Arm service with the fake arm

No hardware needed. All my tests use this.

```
cd apps/arm-helper
python -m venv .venv && .venv/bin/pip install websockets pytest pytest-asyncio
.venv/bin/python service/server.py --fake --port 8765
.venv/bin/python -m pytest
```

### Arm service with the real arm

This has run on the real SO-101 since 2026-12-03. The helper teaches by moving the leader arm, the job replays with one press, and the camera checks the start and drop-off spots. A Done card with before and after pictures shows on the fake arm. On the real arm the move works, but the Done card has not shown yet (see `.kiro/specs/real-done-card`). A Can't run card says why it stopped, and STOP is always there. Tests still only use the fake arm.

1. Set `ARM_PORT` (follower serial port) and `LEADER_PORT` (leader serial port). Calibration ids are `follower` and `leader`, same as in `arm.sh`.
2. Optionally set `ARM_ID`, `LEADER_ID`, and `CAMERA_INDEX`.
3. Mark the spots on the page (saved in the gitignored `arm-marks.json`), or set all four of `MARK_X`, `MARK_Y`, `MARK_W`, `MARK_H`. The camera check refuses to run without a mark.
4. Run `server.py` without `--fake`.
5. Set the foot pedals to send Space (the switch) and Escape (STOP).
6. Start the web app with `npm run dev -w web` and open `http://localhost:5173/arm.html`. Teach a job, name it, and run it on the real arm. The service only accepts connections from that page's origin.

Speed in a step is a 0..1 fraction of the Python cap in `motion.py`. Speed caps and defaults are in `motion.py` and `.kiro/steering/arm-safety.md`. More detail is in `apps/arm-helper/README.md`.

## My Kiro team

Eight Kiro agents in `.kiro/agents/` work like a small product team, plus a Playwright MCP server (headless) in `.kiro/settings/mcp.json`. Each agent's limits are permission rules, not just its prompt.

| Role | What it does | What it can't do |
|---|---|---|
| lead | Takes one request, runs designer, builder, tester, then the three reviewers, sends a "Needs work" back to builder once, writes `.kiro/reports/team-run.md`, commits | Write app code (by prompt), push, touch `skeleton/src`, `.kiro/agents`, `.kiro/steering` |
| designer | Writes the screen spec in `.kiro/specs/<feature>/design.md` | Write anywhere else, run shell commands |
| builder | Writes the code from the spec | Edit `skeleton/src`, steering, agents or tests; commit; open a serial port |
| tester | Writes the failing test first, runs every suite (fake arm), checks in a browser on port 5199 | Change app code; write anything but test files and `.kiro/reports/tests.md` |
| accessibility-checker | Audits the rendered pages in a browser | Write anything but `.kiro/reports/a11y.md` |
| arm-safety | Reviews arm code against the safety rules | Write anything but `.kiro/reports/arm-safety.md` |
| red-team | Tries to break it: odd input, double presses, Space on every control, closed connection, second tab | Fix anything; review its own work |
| release-captain | Runs the lead in check mode on HEAD, writes `.kiro/reports/release-check.md` | Edit code |

```
kiro-cli chat --no-interactive --agent lead "<one request>"
kiro-cli chat --no-interactive --agent release-captain "check the release"
```

## Libraries and pre-existing code

- LeRobot (Hugging Face, Apache-2.0) and the Hiwonder fork, for the SO-101 follower and leader arms. I only use them in `apps/arm-helper/service/so101.py`.
- npm: `vite`, `typescript`, `vitest`, `fast-check`, `jsdom`.
- Python: `websockets`, `pytest`, `pytest-asyncio`. `opencv-python` (`cv2`) is used for the camera check on real hardware only (`hiwonder_camera.py`). It never loads in `--fake` mode or in tests.
- Chrome extension (`apps/chrome-extension`): no new npm packages. It uses the Chrome extension APIs (Manifest V3: storage, sidePanel, tabs, scripting, alarms, notifications) and reuses the existing `@fontsource` fonts. The icons are drawn by `apps/chrome-extension/scripts/make-icons.mjs` (Node only). The optional phone alert posts to ntfy.sh (free, topic only, off by default).
- The browser Web Speech API (`speechSynthesis`) for speech. No cloud services.
- Fonts, from the local `@fontsource` packages (no CDN): Newsreader and Hanken Grotesk, both SIL Open Font License 1.1. The licence text is in `web/public/fonts/<font>/OFL.txt` and ships with the build.
- ffmpeg, only to make the placeholder arm clips.

All the project code is new, written for this hackathon. I did not reuse my old robot code.

## How I used Kiro

I built the whole thing in Kiro, starting from my plan.

- **Specs:** `.kiro/specs/{skeleton,screen-helper,arm-helper,live-link,round-2,home-switch}` each hold requirements, design, and tasks. I built each piece task by task from them.
- **Bugfix spec:** after the first build I reviewed it before touching the real arm and found 11 problems. I wrote them up in `.kiro/specs/arm-ready-fixes/` (current behavior, expected behavior) and had Kiro fix them. The big ones: teaching never read the leader arm, the engine swallowed adapter error messages, and the camera check guessed when no mark was set. Details are in `NOTES.md`.
- **Steering:** `.kiro/steering/` has product, tech, and accessibility rules, so Kiro followed them without me repeating them.
- **Hooks:** `.kiro/hooks/` runs tests on save, an accessibility review when UI files change, a secrets scan before `git commit`, and a skill-format check on the adapters. The `/new-adapter` steering file (manual inclusion, not a hook) scaffolds a new adapter.
- **Property-based tests:** I used `fast-check` for the skill format (save then load gives back the same skill), the scanner timing, the speed clamp in the safety rules, and accessible-name handling in the screen helper.

## License

MIT. See `LICENSE`.

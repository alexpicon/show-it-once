# Show It Once — Kiroween 2026 (Skeleton Crew)

ok so here's the plan. I'm building this solo for Kiroween, Skeleton Crew track. Due **Dec 4, 2pm PT**. Everything gets built in Kiro, starting from this file.

## the idea in one breath

Someone shows a task once, and a person who can't use their hands can run it forever with **one button**.

- A caregiver moves my robot arm through a job one time ("press the chess clock") and gives it a name.
- It shows up right away on a menu. The menu lights up choices one at a time and reads each one out loud.
- The user presses one switch when the right one lights up, and the arm does it.
- The same thing works for screen tasks too ("start a video call with mom").

The cool part is that one skeleton runs **both software and hardware**. A taught skill is the same thing whether it clicks a button on a website or moves a real arm.

**Who it's for:** people with limited hand use (ALS, spinal cord injury, CP, MS) and the people who help them. Switch scanning already exists on phones (iOS Switch Control, Android Switch Access). What doesn't exist is teaching a real robot a new job in 10 seconds and handing it straight to the person who needs it. Mizzou's AT-AT lab is already exploring the SO-101 as an assistive device, so the need is real.

## the skeleton: teach → name → check → replay

This is the whole point, so it has to be real code that both apps actually need. If you take it out, both apps break.

1. **Teach:** record a skill as a list of steps. Each adapter records in its own way (clicks for screens, joint positions for the arm), but they all save to **one skill format**.
2. **Name:** give it a short name and a spoken label, and it lands on the menu.
3. **Check:** before *every* step, ask the adapter "is the world how it was when I learned this?" If not, stop and **say why out loud** ("I can't find the Join button", "the cup isn't on its spot"). Never guess.
4. **Replay:** run the steps through the adapter, with safety rules applied by the skeleton, not by each app.

Plus the **switch menu**, which is part of the skeleton:
- One switch scanning: items highlight one at a time, each label is spoken, press to pick.
- Selection is **by timing, not long press**, since long press is hard with tremor or fatigue. Scan speed is adjustable.
- Optional: say the skill's name to pick it.
- A second switch is a global **STOP** that works from anywhere.
- Fully keyboard-usable, screen reader friendly, high contrast, big targets.

**Adapter interface** (each app implements this, and the skeleton owns everything else):
- `record()` → steps
- `check(step)` → ok, or a reason in plain words
- `run(step)`
- `stop()`

## app 1: arm helper (hardware), its own folder

- **Arm:** Hiwonder SO-101 (follower + leader) through LeRobot (`~/hiwonder-lerobot`).
- **Teach:** the caregiver moves the leader arm and we record the follower's joint path.
- **Clean up the recording:**
  - Cut the wrist sag at the end, from letting go of the leader.
  - Limit speed.
  - Always move **slowly to the start pose** first, never jump there.
- **Checks:**
  - **Camera check:** the Hiwonder webcam compares the object's marked spot to a snapshot from teaching. If it's not there, it says so and doesn't move.
  - **Grip check:** if the gripper closes all the way, it grabbed air. It says "I missed it" and stops.
- **Jobs for the demo** (light, close, actually useful): press the chess clock (DGT 2500), press a big call button, hand over a pen.
- **Switch:** iKKEGOL USB foot pedal set to send a key. The second pedal is STOP.
- **Honest line, said in the app and the video:** "it replays the exact move and can't really see. The object goes on its mark." The camera check isn't a safety system for people. Keep hands out of the reach, and STOP is always live.
- A small local Python service runs the arm and talks to the menu over a websocket.

## app 2: screen helper (software), its own folder

- **Teach:** a helper clicks through a task once. Each step is saved by **what the button is** (role + accessible name, like `button "Join"`), not where it was on screen.
- **Check:** before each click, the element has to exist. If it doesn't, it says "I can't find Join" and stops.
- **Runs on our own demo pages** (video call page, music page, messages page) so judges can try it on the live link with zero setup.
- **Stretch:** a Chrome extension so it works on real sites. Only if app 1 and the live link are done.

## the live link (judges can't touch my arm)

Deployed web app:
- The switch menu running for real (space bar = switch).
- Screen helper teaching and replaying on the demo pages.
- **Arm skills as recorded runs:** picking an arm skill plays the real clip of my arm doing it, plus its step and check log, so the menu → check → replay flow is real even without hardware.

## repo layout (Skeleton Crew needs 2 separate app folders)

```
/.kiro/            specs, steering, hooks  (NEVER gitignored, rules say so)
/skeleton/         skill format, menu + scanning, check/replay engine, speech, safety
/apps/arm-helper/  SO-101 adapter + local service
/apps/screen-helper/  screen adapter + demo pages
/web/              live link (uses skeleton + both apps)
```

Open source license (MIT), visible in the GitHub About section. Public repo.

## kiro, all of it (this is 20% of the score)

- **Specs:** one per piece: skeleton, arm helper, screen helper, live link. Requirements → design → tasks.
- **Steering:**
  - `product.md` (who it's for, the honest lines)
  - `tech.md` (stack, adapter interface)
  - `accessibility.md` (switch rules, timing, contrast, screen reader)
- **Hooks:**
  - run tests on save
  - when the skill format changes, re-check both adapters still match it
  - accessibility check when UI files change
  - scan for keys/secrets before commit (keys only in a gitignored `.env`)
- **Property-based tests** on the skill format (save → load round trip) and the scanner timing.
- Keep notes on what Kiro did well and badly for the write-up and blog post.

## schedule

- **Dec 1 (today):**
  - **Request Kiro credits before 12:00 PM PT.** Hard deadline.
  - Arm replay test: record "press the clock" once and replay it 10 times. 8+ hits means go.
  - Set up the Kiro project, steering and the skeleton spec.
- **Dec 2:** skeleton (format, menu, check/replay) + arm helper working end to end on the real arm.
- **Dec 3:**
  - Screen helper + demo pages.
  - Deploy the live link.
  - Record the arm clips.
- **Dec 3 night:** blog post (says it's for Kiroween 2026, goes for the Bonus Blog Prize) + social post that starts with #KiroweenHackathon26 (Social Blitz).
- **Dec 4 morning:** video (<3 min, public YouTube), write-up, submit **by noon**, leaving a 2 hour buffer.

If the SO-101 fails the replay test, fall back to the reBot B601 (with its Star Arm 102 leader). Only if it fails, because it's 48 V and more safety work.

## demo video (under 3 min)

1. Plain first line: "My friend can't use her hands. This lets anyone teach my robot a job in 10 seconds, and she runs it with one button."
2. A caregiver teaches "press the clock" with the leader arm, which takes about 10 s.
3. The user presses the foot pedal on the menu, and the arm presses the clock.
4. Move the clock off its mark. The arm says "the clock isn't on its spot" and doesn't move.
5. Same pedal, laptop: "call mom" runs on the screen.
6. One line on the skeleton (two folders, one skill format), then a quick look at the Kiro specs and hooks.

No code on screen, nothing cringe.

## rules stuff

- Everything is new code written after Oct 30, in Kiro.
- I'm **not** reusing my Cal Hacks robot code (Tempo), just the gear. Disclose LeRobot and any libraries in the README.
- `.kiro` at the repo root, committed.
- Submit: live URL, description, YouTube link, repo, category (Skeleton Crew), how I used Kiro.
- Student prize: I'm at Georgia Tech, so Best Student Project is in play.

## gear

- SO-101 leader + follower
- 2 USB foot pedals
- Hiwonder camera
- Mic
- DGT 2500 clock + chess set
- Key Lights + Elgato mount for filming
- Monitor for the menu
- Backup: reBot B601 + Star Arm 102

# Round 2 fixes: bugfix spec

Each item: current behavior, expected behavior, what must not change.

1. **Arm skills use `press`.** Current: the real arm service only accepts `move` and `grip`, but the shipped arm skills and the router use `press`. Expected: shipped arm steps are only `move` (with a joint `path`) or `grip`; the router has no `press`. Unchanged: clips, logs, menu labels.
2. **Call for help moves the arm first.** Current: the arm runs before the screen steps are checked, so a hidden button leaves a physical action done. Expected: Call Mom and Join run first, then the arm presses. Unchanged: one log, spoken reasons.
3. **Help chime is harsh and can lie.** Current: square wave at gain 1, no ramps, check() never tries resume(), STOP during resume() still starts a tone. Expected: sine wave, gain at most 0.3, about 50 ms ramps; check() fails with "I can't play sound." if the context is not running after resume(); STOP during resume() starts no tone and leaves no timer.
4. **Single-adapter job called mixed.** Current: the help chime job has kind `mixed`. Expected: kind `other`; `mixed` only for jobs using more than one adapter.
5. **Invalid new-adapter hook.** Current: `.kiro/hooks/new-adapter.json` uses a trigger and action type that are not in the v1 schema. Expected: a manually included steering file `.kiro/steering/new-adapter.md`, run with `/new-adapter`; docs updated; the other four hooks match v1.
6. **Scaffold leaves half-made folders.** Current: a failure after `mkdir` leaves `apps/<name>`. Expected: the script removes the folder it made and leaves package.json unchanged.

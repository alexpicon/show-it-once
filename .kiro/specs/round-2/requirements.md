# Round 2: requirements

Software parts only. The screen layout redesign and the calibration screen wait for a mock.

1. **Mixed jobs.** WHEN a skill has kind `mixed`, THE skeleton SHALL send each step to the adapter that owns its action, through one Engine. STOP SHALL reach every adapter, even if one throws. An action nobody owns SHALL fail with a plain spoken reason. `record()` is not supported on the router.
2. **Mixed job on the live link.** THE menu SHALL offer "Call for help": the recorded arm presses the call button, then the screen helper runs Call Mom and Join. One step and check log. IF the screen check fails, THE job SHALL stop and say why.
3. **Switch timing setup (logic).** GIVEN measured press delays, THE skeleton SHALL return a scan time clamped to the scanner's MIN/MAX dwell, never below the median delay plus a margin (unless the MAX cap forces it).
4. **Build your own adapter.** `skeleton/ADAPTER.md` explains the 4 methods. A user-triggered Kiro hook runs a script that scaffolds `apps/<name>/` (package.json, src/adapter.ts, skill-format test) and adds it to the workspaces.
5. **Help chime adapter.** `apps/help-chime/`, action `alert`: run() plays a loud tone and speaks "I need help"; check() fails with "I can't play sound" without audio; stop() silences. A "Help chime" job is on the live link menu.
6. **Docs.** README covers mixed jobs, ADAPTER.md, the hook and the third adapter.

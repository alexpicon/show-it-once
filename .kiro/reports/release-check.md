# Release check

Setup: used the dev server already on http://localhost:5176. Port 5173 serves a different worktree and was not used. Port 8765 is held by a service I didn't start (PID 8782). It was not connected to or stopped. The arm page showed "not connected". I started nothing, so there was nothing to stop. The real arm was never used.

- **Adapters:** Pass. `check-adapters.sh` exited 0, and 579 tests passed across 6 workspaces. Python: 213 passed with the fake arm.
- **Accessibility:** Needs work. Space is swallowed on the Speech checkbox and the STOP button on `/` (`skeleton/src/menu.ts`, `typesSpace()`), so a keyboard-only user can't turn speech off.
- **Arm safety:** Needs work. When the saved start-spot reference can't be decoded, "Is the arm OK?" says the bottle is on its spot (`service/ready.py:76-78`). No motion is involved, and the run's own check still fails safely.

## Details
- Accessibility: [.kiro/reports/a11y.md](a11y.md). Second finding: two aria-live regions on each page.
- Arm safety: [.kiro/reports/arm-safety.md](arm-safety.md). Second finding (low): `tests/test_hw_import_guard.py` could import `lerobot` if pytest runs under the LeRobot Python. Also for Alex to confirm: the first move goes from 20 to 120 deg/s after 1.5 s, not on arrival (`server.py:249`).
- Adapters: no report file, since check mode creates none. Summary: 15/7/11/68/2/36 test files, 75/26/57/266/11/144 tests (6 suites), all passed. The output doesn't say which suite belongs to which workspace.

## Not checked
Connected arm states, the "Mark the spots" dialog, the switch setup flow, real screen readers, the Chrome extension.

No subagent failed.

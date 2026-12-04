# Release check

Web: http://localhost:5176. Arm service not reachable (port 8765 held by another process; not started, not connected). Arm page audited as rendered.

- **Adapters:** Pass. `check-adapters.sh` exit 0; 576 JS tests and 213 fake-arm pytest passed, 0 failed. Note: the upstream-lerobot venv has no pytest, so `apps/arm-helper/.venv` was used.
- **Accessibility:** Needs work. On `/arm.html` the Settings sliders (417x16) and speech checkbox (414x13) are far below 44 px.
- **Arm safety:** Needs work. The teaching chase after the first move runs up to 120 deg/s. It is within `clamp_delta` but is not written in `arm-safety.md`. Alex must confirm or remove it.

## Details
- Accessibility: [.kiro/reports/a11y.md](a11y.md). It did not test Space, Escape or STOP reaching the arm, because the arm service was unreachable.
- Arm safety: [.kiro/reports/arm-safety.md](arm-safety.md)
- Adapters, test output summary:

| Workspace (unnamed in output) | Files | Tests |
|---|---|---|
| 1 | 15 | 75 |
| 2 | 7 | 26 |
| 3 | 11 | 57 |
| 4 | 67 | 263 |
| 5 | 2 | 11 |
| 6 | 36 | 144 |

  Total 138 files, 576 tests, 0 failed. Arm pytest: 213 passed in 25.7 s.

No subagent failed.

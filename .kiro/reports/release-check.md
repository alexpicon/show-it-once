# Release check

- **Adapters:** Pass. No failures. 598 TS tests (141 files) and 214 Python tests pass, and check-adapters.sh exits 0.
- **Accessibility:** Needs work. Two aria-live regions per page where the rule says one. `/arm.html` Settings sliders and checkbox are under 44 px, and `#sio-list` has a 0 px focus target.
- **Arm safety:** Needs work. `--tick` below 0.02 on the real arm moves about 20x faster than the caps (`server.py:232`, `:402`). Fix: reject it unless `--fake`.

## Details
- Accessibility: [.kiro/reports/a11y.md](a11y.md)
- Arm safety: [.kiro/reports/arm-safety.md](arm-safety.md)
- Adapters: `check-adapters.sh` passed. `npm test` ran 7 workspaces: 141 files, 598 tests, 0 failed. `pytest` in `apps/arm-helper`: 214 passed.

## Run notes
- Port 8765 was held by a service Alex did not start. It was not contacted, stopped or replaced, and the arm service was not started.
- The a11y audit stubbed WebSocket before loading `/arm.html`, so only the no-arm states were checked (not teach flow, running a job or camera dialog).
- The dev server on 5173 was already running, so it was left alone.
- No subagent failed.

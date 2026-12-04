# Kiro team: tasks

- [x] 1. Workspace MCP: `.kiro/settings/mcp.json` with Playwright, headless, no keys.
- [x] 2. Agent `adapter-builder`.
- [x] 3. Agent `a11y-auditor`.
- [x] 4. Agent `arm-safety-reviewer`.
- [x] 5. Agent `release-captain`.
- [x] 6. README section "My Kiro team".
- [x] 7. Run the release-captain headless once and commit agents, mcp.json and the three reports.

## Fixes from the step 41 reports

- [x] 8. Arm page Settings: sliders and speech checkbox get 48 px hit areas (test: `web/src/arm-settings-size.test.ts`).
- [x] 9. `arm-safety.md` "Teaching chase" bullet, and `arm-safety-reviewer` checks findings against the steering file and marks allowed ones.
- [x] 10. Re-run release-captain and commit the new reports.

## Fixes from the step 44 reports

- [x] 11. Space works native controls (Speech checkbox, STOP, buttons, select) and no longer moves the scan; STOP still stops on Space and Escape (tests: `skeleton/src/menu.test.ts`).
- [x] 12. "Is the arm OK?" says "Not ready: I can't read the saved start spot. Mark the spots again." when the start reference can't be decoded (test: `tests/test_ready.py`).
- [x] 13. One aria-live region per page: the timeline and `#cam-status` fold into the menu's `.sio-live` (test: `web/src/layout-log.test.ts`).
- [x] 14. `test_hw_import_guard.py` uses a stub `lerobot` and skips when the real one is importable.
- [x] 15. `call` routes to `home-switch` in `DEFAULT_OWNERS` (test: `skeleton/src/routing-adapter.test.ts`).
- [x] 16. Re-run release-captain and commit the reports.

## Fixes from the step 45 findings

- [x] 17. `release-captain` starts its own `npm run dev -w web -- --port 5199 --strictPort`, never reuses another dev server, gives `a11y-auditor` that URL, stops it at the end; the auditor stubs WebSocket before any page loads and both reports name the audited URL and commit (`release-check.md` has it first).
- [x] 18. Real arm rejects `--tick` below 0.02 at startup ("--tick below 0.02 is only for --fake."); `--fake` keeps any tick (test: `tests/test_tick_guard.py`).
- [x] 19. `#sio-list` has a real 64 px minimum height, so its focus ring surrounds an area (test: `web/src/sio-list-focus.test.ts`).
- [x] 20. Run release-captain once and commit the reports.

## Fixes from the step 47 reports

- [x] 21. Commit the current reports as "Release check at 79dc993".
- [x] 22. `.playwright-mcp/` is gitignored.
- [x] 23. Demo page switches (Redesign, Rename, No answer) are full-row labels, 48 px tall hit area (test: `apps/screen-helper/src/demo-switch-size.test.ts`).
- [x] 24. `accessibility.md` says one live region per document (an iframe is its own document); `a11y-auditor` counts per document.
- [x] 25. First-move note stays an open question for Alex at the top of NOTES.md; code untouched.

## Fixes from the outside QA review of steps 41-47

- [x] 26. Space is the switch again on every page button, select and summary; only the menu's own controls (`.sio-controls`: Speech checkbox, STOP) and inputs keep Space (test: `skeleton/src/menu.test.ts`).
- [x] 27. Setup: Space on the focused "Press here" button presses once; keydown and keyup are prevented (test: `web/src/setup-double-press.test.ts`).
- [x] 28. Agent permissions proven with `kiro-cli`: `permissions.rules` works; allow-only rules do not restrict, so each agent now has a deny-everything-else rule with `exclude` (see NOTES.md).
- [x] 29. adapter-builder `npm test*`, `npm run *`, `npm install`; release-captain `curl *localhost:5199*` and `kill [0-9]*` (prompt: kill only the PID it started); Playwright MCP pinned to `@playwright/mcp@0.0.86`.
- [x] 30. home-switch: no username/password in the address, hosts matched case-insensitively, `check()` asks the origin root and never the webhook path (tests: `apps/home-switch/src/adapter.test.ts`).
- [x] 31. `.DS_Store` in `.gitignore`.

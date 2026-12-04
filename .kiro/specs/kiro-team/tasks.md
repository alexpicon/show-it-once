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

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

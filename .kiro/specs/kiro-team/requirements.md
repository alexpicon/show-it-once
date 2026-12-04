# Kiro team: requirements

Project agents, a workspace MCP server and subagents that do real checks on this repo. Formats follow the Kiro docs for CLI V3 (custom agents, subagents, `.kiro/settings/mcp.json`).

1. **MCP.** The workspace shall define one MCP server, Playwright, started headless with `npx @playwright/mcp@latest --headless`, with no keys or env values.
2. **Agents exist.** The workspace shall define four agents in `.kiro/agents/`: adapter-builder, a11y-auditor, arm-safety-reviewer, release-captain. Each shall have a one-line description saying when to use it, a short prompt, and only the tools it needs.
3. **Adapter builder.** When asked for a new adapter, adapter-builder shall start from `.kiro/hooks/scripts/new-adapter.sh`, write the failing skill-format test first, and run the tests before it says it is done. It shall not edit `skeleton/src`. It shall load `skeleton/ADAPTER.md`, `new-adapter.md` and `accessibility.md`.
4. **Check mode.** Where it is told to run in check mode, adapter-builder shall run `.kiro/hooks/scripts/check-adapters.sh` and the full test suite and create no files.
5. **A11y auditor.** When run, a11y-auditor shall open the live link pages with the Playwright MCP and check the rendered page against `accessibility.md`: 44px targets, visible focus, one aria-live region, contrast, keyboard only, reduced motion, STOP reachable. It shall write findings (file, rule, what it saw, screenshot path under `.kiro/reports/shots/`) to `.kiro/reports/a11y.md`. It shall not edit code.
6. **Arm safety reviewer.** When run, arm-safety-reviewer shall review a git range (default: last 80 commits touching `apps/arm-helper` or `web/src/arm-*`) against `arm-safety.md` and write `.kiro/reports/arm-safety.md` with file, line and rule per finding, or "No findings" per rule. It shall not edit code.
7. **Release captain.** When run, release-captain shall start a11y-auditor, arm-safety-reviewer and adapter-builder (check mode) as parallel subagents, wait for all three, and write `.kiro/reports/release-check.md` with one line per area (Pass / Needs work + top finding) and links to the three reports. It shall not edit code.
8. **Write limits.** While running, the read-only agents shall be allowed to write only under `.kiro/reports/`, and adapter-builder shall be denied writes to `skeleton/src/`.
9. **Arm safety.** No agent shall open a serial port, import `lerobot`, or move a real arm.
10. **README.** README.md shall have a "My Kiro team" section with one line per agent and the two headless commands.

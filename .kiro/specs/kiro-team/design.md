# Kiro team: design

- **Format.** JSON agent files (`name`, `description`, `prompt`, `tools`, `permissions.rules`, `resources`, `includeMcpJson`). CLI V3 fields only. `toolsSettings`, `allowedTools` and `toolAliases` are legacy and not used.
- **Tools.** Selectors: `read`, `write`, `shell`, `@playwright`, `subagent/<name>`. The captain lists `subagent/<name>` for the three agents (no `*` or `@builtin`, which would allow any agent).
- **Limits.** `permissions.rules` with capability `fs_write`: allow `.kiro/reports/**` for the reviewers; deny `skeleton/src/**` for adapter-builder. Shell is allowed only for named commands. The captain has a `subagent` allow rule for the three names.
- **MCP.** `.kiro/settings/mcp.json` holds Playwright. Only a11y-auditor sets `includeMcpJson: true`.
- **Resources.** `file://` entries for the steering and ADAPTER files each agent needs.
- **Run.** `kiro-cli chat --no-interactive --agent <name> "<task>"`. The auditor needs the web dev server (5173) and the fake arm service (8765); the captain starts them when they are not running and stops what it started.
- **Reports.** `.kiro/reports/{a11y,arm-safety,release-check}.md`, screenshots in `.kiro/reports/shots/`.
- **Gaps.** Prompt files are inline in JSON. Kiro cannot restrict `write` to paths except through permissions rules, which is what is used.

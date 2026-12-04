# Role team: design

- One JSON file per agent. Tools: `subagent/<name>` plus a `subagent` allow rule for the lead and release-captain only.
- Each agent ends with `deny` on `**` (writes) and `*` (shell) with `exclude` = its allowed list, because an allow list alone does not restrict.
- A subagent is also checked against its parent's rules (stricter wins). A first lead with a `**` write deny blocked designer's allowed write (probe), so the lead cannot deny `apps/**` or tests. Its "no app code" is in the prompt; its permissions deny only `skeleton/src`, `.kiro/agents`, `.kiro/steering`. A probe with those rules let designer write under `.kiro/specs/` again (probe file deleted).
- Builder cannot write tests by path globs (`*.test.ts`, `tests/**`, `test_*.py`, `conftest.py`). Kiro cannot tell "tests it wrote for this request", so the tester owns all tests.
- Lead shell allow list: git status/diff/log/show/rev-parse/add/commit. Push, reset, checkout denied.
- Own dev server only: port 5199, stub WebSocket, never 8765 or 5173.
- Reports: team-run.md (lead), tests.md (tester), a11y.md, arm-safety.md, red-team.md, release-check.md (release-captain).

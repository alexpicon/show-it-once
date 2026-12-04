# Role team: requirements

The four Kiro agents become a small product team with roles. Format: CLI V3 `permissions.rules` (allow rules plus a trailing deny with `exclude`), as proven in step 49.

1. **Agents.** `.kiro/agents/` shall hold lead, designer, builder, tester, accessibility-checker, arm-safety, red-team and release-captain. The old adapter-builder, a11y-auditor and arm-safety-reviewer are replaced by builder, accessibility-checker and arm-safety.
2. **Lead.** The lead shall take one request, run designer, then builder, then tester, then accessibility-checker, arm-safety and red-team in parallel, check each result, and write `.kiro/reports/team-run.md` (who, what, result, in order). If a reviewer says Needs work it shall send the finding to builder once and re-check. It shall be the only agent that may `git commit`, using the Commits rule in `tech.md`. It shall never write app code.
3. **Designer.** Shall write `.kiro/specs/<feature>/design.md` (scan order, 44 px targets, plain words, one live region per document) and be able to write only under `.kiro/specs/`.
4. **Builder.** Shall write code from the spec, never edit `skeleton/src`, `.kiro/agents`, `.kiro/steering` or test files, never commit, never open a serial port or import `lerobot`.
5. **Tester.** Shall write the failing test first, run every suite (fake arm only), check in a browser on port 5199 with a stub WebSocket (never 8765), and write only test files and `.kiro/reports/tests.md`.
6. **Reviewers.** accessibility-checker, arm-safety and red-team shall write only their own report. red-team shall never review its own work.
7. **Release captain.** Shall stay as a thin wrapper that runs the lead in check mode (review HEAD, no request).
8. **Proof.** Designer, tester and red-team shall be shown refused when asked to write README.md, and builder refused on `git commit`.
9. **Docs.** README "My Kiro team" shall have a role / does / can't table.
10. **Untouched.** No change to motion code, caps, the teach sampler or replay timing.

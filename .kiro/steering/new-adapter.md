---
inclusion: manual
---

# New adapter

Run this when I type `/new-adapter` in Kiro chat.

1. Read `skeleton/ADAPTER.md`.
2. Ask me for the adapter name (lowercase letters, digits, dashes) and, optionally, the action it owns (default: the name).
3. Run `.kiro/hooks/scripts/new-adapter.sh <name> [action]`. If it fails, show me the message and stop. It removes any folder it made.
4. Run `npm install` in the repo root.
5. Run the new workspace's tests: `npm test -w @show-it-once/<name>`.
6. Tell me what to fill in: `check()`, `run()`, `stop()`, and adding the action to the owners map in `skeleton/src/routing-adapter.ts`. Use kind `other` for a single-adapter job and `mixed` only when a job uses more than one adapter.

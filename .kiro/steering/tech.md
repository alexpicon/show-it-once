# Tech

## Repo layout (npm workspaces monorepo)
- Workspaces: `skeleton/`, `apps/arm-helper/`, `apps/screen-helper/`, `web/`.
- Root `package.json` defines the workspaces; shared deps installed once at the root.

## Language and build
- TypeScript everywhere, compiled/bundled with Vite. No UI framework: plain DOM + TS.
- Tests: Vitest, plus fast-check for property-based tests (skill format save→load round trip, scanner timing).

## Speech
- Browser Web Speech API (`speechSynthesis`) only. No paid services, no cloud TTS.

## Arm service
- Python 3.12, using the venv at `~/hiwonder-lerobot/upstream-lerobot/.venv`.
- Talks to the browser over a localhost websocket with a JSON protocol (commands in, status/check results out).
- Must support `--fake` mode (no serial port, no hardware). All tests use `--fake` mode; tests never connect to the real arm or any serial port.

## Adapter interface
Every adapter (arm, screen) implements exactly:
- `record()` → steps
- `check(step)` → ok, or a plain-language reason
- `run(step)`
- `stop()`

One skill JSON format is shared by both apps; the skeleton owns the menu, scanning, check/replay engine, speech, and safety rules. Adapters never implement safety themselves.

## Misc
- No secrets in any file; keys only in a gitignored `.env`.
- `.kiro/` is committed (steering, specs, hooks).
- MIT license, public repo.

## Commits
- Every commit uses the existing git identity from `git config`. Never hardcode an author name or email.
- Each commit message ends with exactly one trailer: `Co-authored-by: Kiro Agent <244629292+kiro-agent@users.noreply.github.com>`
- No other co-author or attribution lines.

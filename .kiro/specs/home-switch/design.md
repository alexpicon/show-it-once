# Home switch: design

Built by the adapter-builder agent from `.kiro/hooks/scripts/new-adapter.sh`; this records it.

- `apps/home-switch/src/adapter.ts`: `HomeSwitchAdapter` implements `Adapter` from the skeleton. `loadLocalConfig(path)` reads the gitignored local file (missing file means no list, no tokens).
- `check()`: action, URL and allowed host first (no network), then one HEAD request with a 3 s timer.
- `run()`: one request with a 5 s timer, status 200 to 299, optional text match on the body.
- One private `send()` makes every request with `redirect: 'manual'` and its own AbortController, kept in a set. `stop()` empties the set and aborts each. A request missing from the set when it fails was stopped, not timed out.
- Private hosts: localhost, `[::1]`, `.local`, 127/10/192.168/169.254/172.16-31, IPv6 fc/fd.
- Tests: `src/adapter.test.ts` (local http server) and `src/skill-format.test.ts`.

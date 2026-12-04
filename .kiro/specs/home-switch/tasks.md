# Tasks

Built by the adapter-builder agent; this spec records it.

- [x] 1. Scaffold with `new-adapter.sh home-switch call`, add to workspaces. Test: `skill-format.test.ts`.
- [x] 2. `record()` builds a `call` step. Test: `adapter.test.ts` (record).
- [x] 3. `check()` allowed hosts and bad addresses. Test: refuses a host not on the list; public hosts refused.
- [x] 4. `check()` HEAD with 3 s timeout. Test: cannot reach the lamp.
- [x] 5. `run()` 2xx, success text, 5 s timeout. Tests: passes, lacks text, non-2xx, times out.
- [x] 6. `stop()` aborts a request in flight. Test: STOP aborts a request in flight.
- [x] 7. Tokens in a gitignored local file, example beside it.
- [x] 8. Review fix (step 44): no redirects. Test: does not follow a redirect to another address.

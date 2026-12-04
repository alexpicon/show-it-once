# Home switch: requirements

The adapter-builder agent built `apps/home-switch/` (step 43). This spec records it after the fact. Review fix in step 44: redirects are no longer followed.

1. **Action.** The adapter shall own one action, `call`, with params `url`, `method` (default POST), `name` and an optional `device` used in spoken reasons, and `expect.text` as the optional success text.
2. **Four methods.** The adapter shall implement `record()`, `check(step)`, `run(step)` and `stop()` and no safety rules of its own.
3. **Skill format.** A skill with `call` steps and kind `other` shall save and load unchanged.
4. **Address list.** While `allowedHosts` is set, the adapter shall only call hosts on it. While it is empty, only localhost and private network addresses.
5. **Bad address.** If the URL is not http or https, or the host is not allowed, then `check()` shall return a plain reason and send nothing.
6. **Reachable.** When checking, the adapter shall send HEAD (never a GET or POST that could trigger the device) and treat any reply as reachable. If nothing answers in 3 seconds, it shall say "I can't reach the lamp."
7. **Run.** When running, the adapter shall send the method and accept only a 2xx reply. If the reply lacks `expect.text`, it shall say the device answered but didn't say it. Timeout is 5 seconds.
8. **No redirects.** The adapter shall not follow a redirect, so a reply can't send it to an address that is not on the list.
9. **STOP.** When `stop()` is called, the adapter shall abort every request in flight at once, and the pending call shall fail with "Stopped.".
10. **Reasons.** Every reason shall be one short plain sentence with no step ids or codes.
11. **Secrets.** Tokens and the host list shall live only in `apps/home-switch/home-switch.local.json` (gitignored). The repo has only `home-switch.example.json` with a placeholder.
12. **Tests.** Tests shall use a local server on 127.0.0.1 and never reach the internet.
13. **Skeleton.** `skeleton/src` shall not change. `call` is not in the routing owners map, so it is for single-adapter jobs.

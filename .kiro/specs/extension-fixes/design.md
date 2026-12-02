# Extension fixes: design

- `rehearsal.ts`: `withFinal(skill)` marks the last step final when none is. Used by `rehearseJob` and `spotPass`.
- `tab-adapter.ts`: spot mode skips final steps (`onSpot(step, hit, skipped)`); after `run`, a `ran` flag makes `ensureTab` wait for a navigation start (`navGraceMs`) or a loading tab before it may navigate.
- `bg.ts`: `runJob` claims `current` before any await and refuses when `current`, `rehearsing` or `fixEngine` is set. `teach-state` returns `steps` and `lines`. Running job `{id, name, tabId}` in `chrome.storage.session` key `running`; `install()` reports a leftover one. `scheduleMorning` reads `chrome.alarms.get` first. ntfy uses `AbortController` (`ntfyMs`). Rehearsals tell the active tab (`rehearse-guard`) so Space/Escape stop them.
- `content-core.ts`: keys handled before `init` ends (sends `stop`); choices ignore the text-field exception; `env.keepAlive(on)` while running. `content.ts` holds a port and pings it.
- `screen-helper/src/recorder.ts`: `sensitiveKind(el)` for password, card, code fields.
- `overlay.ts`: one persistent live region, listbox with `tabindex=0` and `aria-activedescendant`.
- `panel.ts`: wordmark is the h1; keydown stop also while checking jobs.

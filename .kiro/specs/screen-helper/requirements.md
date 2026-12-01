# Screen helper: requirements

Package `apps/screen-helper/`. A screen adapter plus three demo pages. Runs in the page; no browser extension.

## 1. Teaching
- 1.1 When teach mode is on, the adapter shall record each click on a demo page as a step with `action: "click"` and `params: {role, name}` taken from the element's accessible role and accessible name.
- 1.2 The adapter shall not store coordinates, CSS selectors or element ids in a step.
- 1.3 If a clicked element has no accessible name, then the adapter shall skip it and speak "That has no name, I can't teach it."
- 1.4 When teaching ends, the adapter shall return the steps to the skeleton, which saves them as a skill with `kind: "screen"`.

## 2. Check
- 2.1 Before each step, `check(step)` shall look for exactly one visible, enabled element matching `role` and `name`.
- 2.2 If none is found, then `check` shall return "I can't find <name>."
- 2.3 If more than one matches, then `check` shall return "I found more than one <name>, so I won't guess."
- 2.4 If the element is disabled or hidden, then `check` shall return "<name> is there but I can't use it right now."

## 3. Run and stop
- 3.1 `run(step)` shall click the element found by the check, and shall focus it so screen readers follow.
- 3.2 `stop()` shall cancel any pending step and shall leave the page unchanged.
- 3.3 The adapter shall not implement safety rules itself; it relies on the skeleton engine.

## 4. Demo pages
- 4.1 The package shall include three static pages: video call (Join, Mute, Call Mom), music (Play, Next, Volume up), messages (Compose, To: Mom, Send).
- 4.2 Each page shall be usable by keyboard and screen reader, with real `button`/`link` roles and visible names.
- 4.3 Interactive elements shall be at least 44×44 px, with a visible focus ring and AA or better contrast.
- 4.4 Each page shall show a status line (`aria-live`) that reports what happened, e.g. "Joined call with Mom."
- 4.5 The video call page shall support the demo skill "start a video call with mom" (Call Mom, then Join).
- 4.6 Each page shall work with scripts only from this repo, with no network calls.

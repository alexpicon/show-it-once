# Screen helper: design

## Layout (`apps/screen-helper/src/`)
- `adapter.ts`: `ScreenAdapter implements Adapter` (`record`, `check`, `run`, `stop`).
- `a11y.ts`: `roleOf(el)` (explicit `role` or implicit for button, a[href], input types) and `nameOf(el)` (simplified accessible-name: `aria-labelledby`, `aria-label`, label, text content, `alt`/`title`). `findByRoleName(root, role, name)` returns all matches.
- `recorder.ts`: capture-phase `click` listener, builds steps, ignores unnamed elements.
- `pages/`: `video-call.html`, `music.html`, `messages.html`, shared `pages.css`, small `page.ts` per page for the status line.
- `index.ts`: exports the adapter and `mountDemoPage`.

## Decisions
- Matching is by exact role + case-insensitive trimmed name. Ambiguity fails the check, never picks the first.
- Visibility: not `hidden`, not `aria-hidden`, `display` not none, nonzero size. Enabled: not `disabled`, not `aria-disabled="true"`.
- The adapter takes a `root: Document` so tests run on jsdom with the real demo page HTML.
- Real-world sites are out of scope. The Chrome extension is a stretch goal and is not planned here.
- Step shape: `{id, action:"click", params:{role,name}, expect:{role,name}}`.

## Tests (Vitest, jsdom)
- `a11y.test.ts`: role and name computation, fast-check on trimming and case.
- `adapter.test.ts`: check messages, run clicks, record produces role+name only.
- `pages.test.ts`: each page has its named controls, 44px min size via CSS class, status line is `aria-live`.
- `e2e-skill.test.ts`: record "call mom", save and load via skeleton, replay with the engine, then remove Join and see "I can't find Join."

# Studio fixes: design

- 1: `.stage-view` becomes a short surface (iframe 300px at wide screens, page scrolls inside it). `.under` (checks, clip) sits directly below it in the main column; at 1440x900 the main column is topbar + title + status + 300px + checks. Title and tagline get tighter spacing. Stacks as before under 800px.
- 2: `DemoFrame` puts the picker and its label into the `#teach-tools` panel (top of the panel). `#demo` holds only the iframe (and a hidden heading).
- 3: `stepLabel()` maps action to plain words: click -> "Pressed <name>", move -> "Moved the arm", grip -> "Closed the gripper", alert -> "Played the chime"; otherwise the step's own label.
- 4: `secsText(n)` in `log-view.ts`.
- 5: app.ts sets `#sio-honest` to a short line and the About paragraph to `HONEST_LINE` from the skeleton. Speech still reads `HONEST_LINE`.
- 6: three `<details>`-free buttons would break existing tests, so all three stay as they are in structure but share one class `.tool-btn` (48px, 1px outline, same font, no underline); the setup button keeps its id.
- 7: `rowInfo` branches on `skill.id.startsWith('demo-')`.
- 8: `Speech` keeps a counter `token`; handlers compare to it. `cancel()` bumps it.
- 9: `.row-speaking` colour and bars use `--ink`; ratio computed in a test.
- 10: `.tl-dot` shows a glyph per state through an inline SVG-free CSS pseudo-element; `.tl-state` words are Waiting / Passed / Failed / Stopped.
- 11: test only.
- 12: `web/public/fonts/<font>/OFL.txt` copied from the fontsource packages (ships through Vite's public dir); README lists both fonts.

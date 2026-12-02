# Studio fixes: bugfix spec

Source: Alex's review of the Studio look (step 9). Each item: current behavior, expected behavior, what stays the same.

1. **Below the fold.** Current: at 1440x900 the CHECKS timeline and ARM CLIP are below the first screen. Expected: the call surface is about 300px tall at 1440 wide; CHECKS and ARM CLIP show on the first screen; jobs panel stays on the right. Unchanged: demo page works, iframe still reachable.
2. **Page picker above the call.** Current: the "Demo page" dropdown sits above the call. Expected: it lives in Teach a job; the page area shows only the page.
3. **Code-like step labels.** Current: "click Call Mom". Expected: "Pressed Call Mom", "Pressed Join", "Moved the arm", "Closed the gripper", "Played the chime". The "Looked for…" line stays.
4. **"0.0 s".** Expected: "under 0.1 s" below 0.1 s, else one decimal.
5. **Safety text twice.** Expected: jobs panel shows "Arm jobs are recordings. STOP works when this page is focused."; About has the full text. Spoken text unchanged.
6. **Mixed control styles.** Expected: Teach a job, Set up my switch, Scan speed are the same quiet button, 48px tall, same outline, each opens its panel.
7. **Old jobs say "Comes with the app".** Expected: only `demo-` ids say that; arm recordings say "Recording of the real arm"; other jobs without teach info say "Taught here · Run k times".
8. **Speech race.** Current: after `cancel()` the old utterance's late `onerror` clears speaking while the new label is read. Expected: a per-utterance token; only the current utterance changes the state.
9. **SPEAKING contrast.** Current: 6.35:1 on the lit card. Expected: ink colour (AAA).
10. **Timeline dots are colour only.** Expected: check mark (passed), cross (failed), square (stopped), ring (pending), plus a text word for screen readers. Stopped differs from pending.
11. **Run count rule.** Expected and locked by test: counted only when status is `done`, not on STOP or a failed check.
12. **Font licences.** Expected: OFL.txt for each font next to the font files in the repo and in the build; fonts listed in the README libraries section.

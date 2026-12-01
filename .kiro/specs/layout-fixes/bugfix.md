# Layout fixes: bugfix spec

Eight bugs found in review of the layout step. Each: current behavior, expected behavior, what must not change.

1. **Missed cue pins scan time.** A missed beep counts as 5000 ms, so the 90th percentile of 5 samples is the max. Expected: missed cues are left out of the delays. With 3 or more missed, the scan time is unchanged and the app says "I didn't catch enough presses. Let's try again."
2. **STOP does not cancel setup.** The STOP button and Escape from the iframe stop only the menu. Expected: they also cancel setup and keep the old scan time.
3. **Space ignored in setup from the iframe.** Focus inside the demo page means every cue is missed. Expected: Space and Escape work there too.
4. **Setup is sound only.** The cue text is aria-hidden. Expected: setup start and each "Press now" cue go through the live region. The visible "NOW!" text and the beep stay.
5. **Missing "Recording, not live" on the clip.** The badge on the clip only says "Placeholder clip". Expected: both texts while clips are placeholders.
6. **Empty yellow badge on screen jobs.** `.badge` display overrides `[hidden]`. Expected: hidden badge is not rendered.
7. **Teaching and a running job overlap.** Expected: picking a job while teaching says "Finish or cancel teaching first." and does not run. Start teaching while a job runs says "Wait for the job to finish."
8. **Stale status line.** It says "Press Space to start." while scanning. Expected: "Scanning. Press Space when your job lights up."

Unchanged: all existing tests, the skill format, the skeleton safety rules.

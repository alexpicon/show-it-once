# Studio: requirements

Make the live link look premium and human. Follows `.kiro/steering/design.md` and `accessibility.md`. All features and tests stay.

1. **Layout.** Top bar with wordmark and clock-hand mark, STOP on the right (always visible, Escape too). Left: "RUNNING NOW · STEP n OF m", the job name in serif with the last words italic green, the live page, then CHECKS and ARM CLIP columns. Right: JOBS in one white panel. Bottom: helper links and a quiet status bar. Stacks at phone width, jobs first, no sideways scroll.
2. **Job marks.** Eight inline SVG line drawings (chess clock, call button, pen, video call, music, message, call for help, chime), 32px grid, 1.5px stroke, round caps. Every job row shows its mark.
3. **True rows.** Mark, serif name (20px+), a small line with real data only, and a kind tag (ARM, SCREEN, ARM + SCREEN, SOUND). Taught: "Taught by <name> · <weekday> · <n> s · Run <k> times". Shipped: "Comes with the app · Run <k> times". Arm: "Recording of the real arm · Run <k> times". Taught info is an optional skill field. Run count lives in localStorage.
4. **Lit job.** The highlighted row grows into a larger green-tinted card: 64px mark, 32px name, SPEAKING bars while the label is read, spoken words in italics, a fine dwell line filling along the bottom edge, and a 3px ring. Reduced motion: no fill, "next in n s".
5. **Live pages.** Video call, music and messages pages in the same look. The video call has a CSS room (no face), name in serif, status line, timer once joined, small self-view, round controls. Button names stay exactly: Call Mom, Join, Mute, Play, Next, Volume up, Compose, To: Mom, Send.
6. **Checks timeline.** Vertical timeline: dot (filled passed, ring pending, red failed), step label, what it looked for, seconds measured. Failed shows the spoken reason. The only log.
7. **Arm clip.** Small card: still-frame area (arm silhouette over warm neutral), round play button, clip length, "Recording, not live.". The clip still takes over the page area while an arm step runs.
8. **Status bar.** "Switch: Space", "Voice on/off", "Scan 2.0 s" (real), "Arm: recordings" (live link) or "Arm: connected" (arm.html). Plain text, small dots.
9. **Helper tools.** Teach a job, Set up my switch and Scan speed open as quiet panels. Teaching banner, setup and slider work as before.

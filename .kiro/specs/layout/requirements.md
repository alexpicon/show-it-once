# Layout: requirements

Make the live link look and work like an app. Follows `.kiro/steering/accessibility.md`: black background, white text, yellow badge, cyan focus ring, 48px targets, keyboard only, screen reader, reduced motion.

1. **Top line.** One sentence under the title, one line of keys, safety lines in an "About" section at the bottom.
2. **Two columns.** Menu left (~40%), live demo page right (~60%), status line in big text right above the demo page. Stacks below 800px, no horizontal scroll, iframe tall enough for the video call page.
3. **Arm jobs in the same spot.** The right column shows the arm clip while an arm step runs, then the page again. The "Recording, not live" badge stays on the clip.
4. **One log.** The step and check log shows once under the right column, titled with the job name. No other step output.
5. **Teaching state.** "Teach a new job" is a closed details under the menu. While teaching: red banner "Recording... click buttons on the page", live step count, Save and Cancel. Cancel discards. After save the banner goes, the new job is spoken and highlighted once. "Hide a button" lives in the same section as "Make a check fail".
6. **Switch setup.** "Set up my switch" opens a setup: 5 cues at random 1.5 to 3 s gaps, press delay measured, `scanTimeFromDelays` sets the scan time, result spoken and shown. Escape cancels and keeps the old time. No press in 5 s counts as 5000. Scan time saved in localStorage.

Always: Space and Escape reach the menu from anywhere, also after teaching and after setup. Status changes go through the existing live region.

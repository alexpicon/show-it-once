# Rehearsal: requirements (EARS)

1. Final steps
   - 1.1 The skill format shall accept an optional boolean `final` on each step.
   - 1.2 When a skill without `final` is loaded, the system shall load it unchanged.
   - 1.3 When a helper saves a taught job, the system shall mark the last step final unless the helper chose other final steps in the side panel.
   - 1.4 Where the helper ticks a step as final, the system shall mark that step final.
2. Rehearsal
   - 2.1 When a rehearsal runs, the Engine shall check every step in order.
   - 2.2 While rehearsing, the Engine shall run only steps that are not final.
   - 2.3 While rehearsing, the Engine shall never run an arm step (`move`, `grip`).
   - 2.4 Where an arm service is configured, the rehearsal shall only check that it answers.
   - 2.5 When a check fails, the rehearsal shall stop and report the step and the plain reason.
   - 2.6 When a rehearsal in the extension ends, the system shall close the background tab it opened.
3. Every morning
   - 3.1 The extension shall run a rehearsal of every job once a day at the set time (default 7:00).
   - 3.2 Where the helper changes the time in Settings, the system shall use the new time.
   - 3.3 When the helper presses "Check my jobs now", the system shall rehearse every job at once.
   - 3.4 The side panel shall show each job's last check as "Checked today 7:00 · OK" or "Broken since today 7:00 · <reason>".
4. Tell the helper first
   - 4.1 When a rehearsal finds a broken job, the system shall show a Chrome notification "<job> broke: <reason> Fix it?".
   - 4.2 Where an ntfy topic is set, the system shall also send that text to the topic.
   - 4.3 While a job is broken, the switch menu shall show a quiet "Needs a fix" tag on it.
   - 4.4 When the person picks a broken job, the system shall say "This one needs a fix. I told your helper.", tell the helper, and not run the job.
5. Fix one step
   - 5.1 When the helper presses "Fix it", the system shall open the page at the broken step after running the safe steps before it.
   - 5.2 The system shall say "Show me <step> again" and record only the first click or typing.
   - 5.3 The system shall replace only the broken step and leave all other steps unchanged.
   - 5.4 After the replacement, the system shall rehearse the job again and show "Fixed · took n s" if it passes.
6. Demo
   - 6.1 With the video call test page, "Rename" shall make the morning check fail with "I can't find Join.", the helper shall get the alert, "Fix it" shall re-teach "Answer", and the job shall pass.
   - 6.2 The README "How to test it" shall describe this flow.

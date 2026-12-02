# Proof and suggest: requirements (EARS)

Story: the person presses once and can trust it. The job proves it worked, shows the effort it saved, and when a site changes it hands the helper a one-tap fix.

## 1. Proof it worked
- WHEN a helper teaches a job, the system SHALL, after the last step, note the new text on the page (a status or live region first, then other visible text) and offer it as `success: { text }`.
- The side panel SHALL show "Success looks like: the page says <text>." with an Edit field and a "None" choice while teaching.
- WHEN a job with `success` finishes its steps, the system SHALL wait for that text (60 s by default, settable) and, if it appears, show and speak "Done: <job>. I checked: the page says <text>."
- IF the text does not appear in time, THEN the system SHALL show and speak "<job> didn't finish. The page still doesn't say <text>." with the choices Try again, Tell my helper, Stop.
- WHERE a job has no `success` (an old job), the system SHALL load and run it as before.
- WHEN a rehearsal runs, the system SHALL NOT check or mention success.
- The video call demo page SHALL have a "No answer" switch, saved like Redesign and Rename, after which Join stays on "Ringing her tablet…" and never connects.

## 2. Presses saved
- WHEN a helper teaches a job, the system SHALL count the presses a step-scanning switch user would need by hand (click: focus-order position of the target + 1; typing: row + 1 + column + 1 per character on a QWERTY row-column keyboard) and store `byHand` on the job.
- AFTER each successful run the system SHALL refresh `byHand` from the real pages.
- The job card SHALL say "Saves about N presses each time (1 press instead of N)." and the overlay after a successful run SHALL add "1 press. By hand: about N presses."
- The README SHALL explain the method in one short paragraph.

## 3. AI suggests the fix
- WHEN a step fails with "I can't find <name>" (run or rehearsal), the system SHALL collect same-role candidates (name, position, icon, neighbours), score them by plain logic, and store the top 5 with the failed check.
- WHERE Chrome's built-in AI (`LanguageModel`) is available, the side panel SHALL ask it to pick one candidate with up to 3 reasons using `responseConstraint`. The download SHALL only start from the helper's click on Fix it.
- IF the AI answer is missing, bad, or names an id that is not a candidate, THEN the system SHALL use the logic pick.
- WHEN the helper presses Fix it and a suggestion exists, the panel SHALL show a suggestion card with "Use <New>" and "No, I'll show you". Nothing is pressed by the suggestion itself.
- WHEN the helper presses "Use <New>", the system SHALL replace only that step's target, re-rehearse the job and show the green done state.
- WHEN a job breaks and a suggestion exists, the helper alert SHALL read "<job> broke: <Old> is now <New>? Fix it in one tap."
- No network calls and no keys.

## 4. Polish
- Success messages SHALL use a green style with AAA contrast.
- The old teach line SHALL clear when the helper starts Teach, Run, Fix it or Check my jobs now.

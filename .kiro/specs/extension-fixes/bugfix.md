# Extension fixes: bugfix spec

Found in the review of the Chrome extension and the rehearsal. Each item: current behavior, expected behavior, what must not change.

1. **Compare presses final steps twice.** Current: the replay by spot clicks every step, then our run does them again, so Call or Send fires twice. Expected: the spot replay skips final steps and shows "Skipped: final step". Unchanged: non-final steps are still replayed by spot.
2. **No final step means fully pressed at 7:00; reopened panel loses ticks.** Current: a job with no `final` step is fully run by a rehearsal. The panel reads `lines` but the worker returns `steps`. Expected: with no final step, the last step counts as final (rehearsal and spot replay). The panel shows the steps after it is reopened mid-teach and the saved job keeps its final mark.
3. **Double start.** Current: `current` is set after an await, so two quick runs start two engines. Expected: the second run is refused with "A job is already running."; a run during a rehearsal is refused, and a rehearsal during a run is refused.
4. **STOP gaps.** Current: after a page load mid-run, Space and Escape are not captured until init ends; a rehearsal ignores Escape. Expected: keys are captured from the first moment the content script runs; Escape and STOP stop a rehearsal.
5. **Slow navigation race.** Current: after a click that navigates late, the next check sees the old URL and force-navigates over the page. Expected: wait for a navigation to start and finish, or for a short grace time, and never navigate while one is in progress.
6. **Service worker sleep.** Current: `pending` and `current` live only in memory, the keepalive alarm equals the idle timeout, the morning alarm is recreated on every start. Expected: a port from the page or panel keeps the worker alive while a job runs; the running job id is kept in `chrome.storage.session`, and a restarted worker says the job was cut off; the morning alarm is created only if missing or its time changed.
7. **Privacy.** Current: card numbers, security codes and one-time codes are skipped only with `autocomplete`. Expected: also skipped by name, id, label, placeholder and short numeric fields, with "I don't record card numbers or codes."
8. **ntfy hangs.** Expected: 5 second timeout; on failure say "I couldn't reach your helper's phone. I showed a notification instead."
9. **Choices in a text field.** Expected: while the failure choices show, Space and Escape work even when focus is in a text field.
10. **Screen readers.** Expected: the side panel has a real h1; the overlay has one polite live region and a focusable listbox with `aria-activedescendant`.

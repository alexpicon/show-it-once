# Delete a job, and plain reasons (step 51)

## 1. Delete
- Panel: each job card gets a "Delete" button after Run / Fix it (44 px). It asks in the panel (no `window.confirm`): "Delete 'call mom'? This can't be undone." with "Delete" and "Keep it". Focus starts on "Keep it"; Escape means Keep it.
- Delete sends `delete-job` to the worker. The worker removes the job and its last check, clears the morning alarm when no job is left (the alarm is one per day for all jobs, so there is no per-job alarm), and refuses while a job is running or being checked.
- The panel says "Deleted call mom." in the existing live region (`#teach-msg`, role=status). Focus goes to the next job's Run, else the previous job's Run, else "Teach a job".
- Switch mode: after the jobs, the menu has "Delete <name>" per job. Picking one shows the same ask as a two-item list ("Keep it" first, then "Delete"). The result is announced and spoken.
- Only the `delete-job` message deletes. Runs and morning checks never send it.

## 2. Plain reasons
- One function, `plainReason(raw)` in `plain-reason.ts`. Our own sentences pass through. Error page or failed load: "The page didn't load. Check the internet, then try again." Closed or missing tab: "The tab was closed." Anything else: "Something went wrong on the page." The raw text goes to `console.warn` only.
- Used at the source (TabAdapter, so the Engine's reasons are plain) and at every place that shows a reason: job card (`describeCheck`, also for old stored checks), overlay failure card and its speech, panel run/fix lines, notifications and ntfy.

## Tasks: see tasks.md

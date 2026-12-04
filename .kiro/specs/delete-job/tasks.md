# Delete a job: tasks

- [x] 1. `plainReason` maps raw Chrome text. Test: `apps/chrome-extension/src/plain-reason.test.ts`.
- [x] 2. Every place that shows a reason uses it. Test: `apps/chrome-extension/src/plain-reason-places.test.ts`.
- [x] 3. Panel Delete with in-panel ask, announce, focus, 44 px. Test: `apps/chrome-extension/src/delete-job.test.ts`.
- [x] 4. Worker `delete-job` removes job, check, alarm; runs never delete. Test: `apps/chrome-extension/src/delete-job.test.ts`.
- [x] 5. Switch mode Delete choice with the same ask. Test: `apps/chrome-extension/src/delete-job-switch.test.ts`.

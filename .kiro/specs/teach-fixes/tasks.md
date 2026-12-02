# Teach fixes: tasks

- [x] 1a. A new content copy replaces a dead one; the dead one stops listening. Test: `apps/chrome-extension/src/fix-takeover.test.ts`.
- [ ] 1b. `teach-on` confirms recording; `teachStart` injects once, then says "I can't record on this page. Reload the page and try again." Test: `apps/chrome-extension/src/fix-teach-start.test.ts`.
- [ ] 1c. Step from another tab tells the panel. Test: `apps/chrome-extension/src/fix-teach-tab.test.ts`.
- [ ] 1d. First click not recorded in 2 s: "I didn't catch that…". Test: `apps/chrome-extension/src/fix-teach-catch.test.ts`.
- [ ] 2. Save with no name or steps keeps the teaching. Test: `apps/chrome-extension/src/fix-save-keeps.test.ts`.
- [ ] 3. Failure card shows the reason as the dialog description. Test: `apps/chrome-extension/src/fix-reason.test.ts`.
- [ ] 4. Demo switches saved, applied on load, applied across tabs; the morning check sees Rename. Tests: `apps/screen-helper/src/pages-change.test.ts` (load, other tab) and `apps/chrome-extension/src/fix-morning-switch.test.ts`.

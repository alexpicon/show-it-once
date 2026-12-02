# Extension fixes: tasks

- [x] 1. Spot replay skips final steps. Test: `apps/chrome-extension/src/fix-compare-final.test.ts`.
- [x] 2. No final step means the last is final; reopened panel keeps steps. Test: `apps/chrome-extension/src/fix-final-default.test.ts`.
- [x] 3. One run at a time, none during a rehearsal. Test: `apps/chrome-extension/src/fix-double-start.test.ts`.
- [x] 4. STOP from the first moment; Escape and STOP end a rehearsal. Test: `apps/chrome-extension/src/fix-stop-gaps.test.ts`.
- [x] 5. Slow navigation never force-navigates. Test: `apps/chrome-extension/src/fix-slow-nav.test.ts`.
- [x] 6. Worker sleep: port, session storage, morning alarm only when needed. Test: `apps/chrome-extension/src/fix-worker-sleep.test.ts`.
- [x] 7. Card numbers and codes are not recorded. Test: `apps/screen-helper/src/privacy-fields.test.ts`.
- [x] 8. ntfy timeout and spoken fallback. Test: `apps/chrome-extension/src/fix-ntfy.test.ts`.
- [ ] 9. Choices work from a text field. Test: `apps/chrome-extension/src/fix-choices-field.test.ts`.
- [ ] 10. Panel h1 and overlay listbox/live region. Test: `apps/chrome-extension/src/fix-a11y.test.ts`.

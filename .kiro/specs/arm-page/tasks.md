# Tasks

- [x] 1. Spec and mock committed. Test: none (docs).
- [x] 2. Shared top bar with tabs and `aria-current` on both pages. Test: `topbar-tabs.test.ts`.
- [x] 3. Two-column layout, stacking, fixed sizes, sticky bar above content. Test: `arm-page-layout.test.ts`.
- [x] 4. Hero camera: snapshot, boxes, chips, 3 s refresh when idle, dark fallback. Test: `arm-hero.test.ts`.
- [x] 5. Result card with real before/after crops, snapshot around a run. Test: `arm-shots.test.ts`.
- [x] 6. Job thumbnails stored on save and shown in Jobs with tags. Test: `arm-thumb.test.ts` and a skill-format case.
- [x] 7. "Mark the spots" dialog with fixed sizes and keyboard boxes. Test: `arm-dialog.test.ts`.
- [x] 8. Accessibility checks: switch scanning on the new layout, one live region, alt text, reduced motion, targets. Test: `arm-page-a11y.test.ts`.

## Step 27: polish from the live page

- [x] 9. Empty result slot shows a quiet dashed placeholder with "Before" and "After" tiles, same size. Test: `arm-slot-empty.test.ts`.
- [x] 10. Done card stays until Close or the next run (no 15 s auto close). Test: `arm-done-stays.test.ts` (old auto-close case removed from `arm-proof.test.ts`).
- [x] 11. Jobs panel no longer repeats the long safety paragraph; it stays in the footer, Jobs keeps the list and the Space hint. Test: `arm-jobs-safety.test.ts`.

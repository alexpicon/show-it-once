# Layout fixes: tasks

- [x] 1. Leave missed cues out of the delays. Test: `web/src/fix-setup-missed.test.ts` (one miss does not pin to 5 s; 3 misses keep the old time and say the retry line).
- [x] 2. STOP cancels setup. Test: `web/src/fix-setup-stop.test.ts` (STOP button and Escape keep the old time).
- [x] 3. Setup key listener on the iframe document. Test: `web/src/fix-setup-iframe.test.ts` (Space in the iframe counts, also after a page reload).
- [ ] 4. Announce setup start and cues. Test: `web/src/fix-setup-announce.test.ts` (live region text, visible NOW! stays, beep still plays).
- [ ] 5. Both badges on the arm clip. Test: `web/src/fix-clip-badge.test.ts`.
- [ ] 6. Hidden badge not rendered. Test: `web/src/fix-badge-hidden.test.ts` (CSS rule present, badge hidden for screen jobs).
- [ ] 7. No overlap of teaching and a job. Test: `web/src/fix-teach-overlap.test.ts`.
- [ ] 8. Status line while scanning. Test: `web/src/fix-status-scanning.test.ts`.

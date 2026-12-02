# Proof and suggest: tasks

- [x] 1. Proof it worked (skill `success`, teach guess, wait after run, No answer switch). Test: `apps/chrome-extension/src/proof.test.ts` (found, missing, old job, No answer) and the round trip in `skeleton/src/skill-format.test.ts`.
- [x] 2. Presses saved (`byHand`, count at teaching, refresh after a run, job card, overlay line, README paragraph). Test: `apps/chrome-extension/src/presses.test.ts`.
- [x] 3. AI suggests the fix (candidates, logic pick, AI pick, suggestion card, Use, alert text). Test: `apps/chrome-extension/src/suggest.test.ts`.
- [x] 4. Polish (green success style, teach line clears). Test: `apps/chrome-extension/src/polish.test.ts`.
- [x] 5. README "How to test it" for the three. Test: `apps/chrome-extension/src/readme.test.ts`.

## Polish after a real browser run (step 17)

- [x] 6. No double period: success text in quotes in the overlay, the "didn't finish" line and the panel's "Success looks like". Test: `fix-proof-card.test.ts`.
- [x] 7. Done card: title, green check line, big "1 press" with the quiet "By hand" line, Close (button, Space, Escape, 15 s) instead of STOP. Test: `fix-proof-card.test.ts`.
- [x] 8. "Fixed · checked again, OK" under 1 second. Test: `fix-proof-card.test.ts`.

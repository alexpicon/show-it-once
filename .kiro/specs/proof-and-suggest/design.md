# Proof and suggest: design

- **Skeleton** (`skeleton/src/skill.ts`): `Skill.success?: { text }`, `Skill.byHand?: number`, both validated, both optional. `skeleton/src/presses.ts`: `typingPresses(text)` and `clickPresses(position)`.
- **Content** (`content-core.ts`): while teaching, snapshots page text before each click or change; 700 ms after the last step it sends `success-guess`. Answers `wait-text` (poll, cancelled by STOP). `check` replies carry `presses` (ok) or `candidates` (can't find).
- **Page text and presses** (`proof.ts`, `presses.ts`): visible text lines, live regions first; focus-order position; `traits` (icon, neighbours, index) saved in `step.expect`.
- **Suggest** (`suggest.ts`): `collectCandidates`, `logicPick`, `pickWithAi` (panel only, `LanguageModel`, JSON schema, id must be a candidate).
- **Service worker** (`bg.ts`): `teachEnd` saves `success` and `byHand`; `runJob` waits for the text after the steps, offers Try again / Tell my helper / Stop, refreshes `byHand`; checks keep `candidates`; alerts use the suggestion; `fix-use` replaces only the target.
- **Panel**: success line with Edit and None, presses line on job cards, suggestion card, green `.good` style, teach line cleared on other actions.
- **Demo page**: `noanswer` switch beside Redesign and Rename.

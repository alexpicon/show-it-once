# Bugfix: replay can't find a text field whose placeholder changed (2026-12-04)

## Current behavior
Taught on youtube.com: "Typed 'dont stop me now' in Search or ask a question". On Run: "That step failed. I can't find Search or ask a question." The page has the box, but its placeholder is now "Search". The name came from the placeholder.

## Expected behavior
Replay finds the field by role and name first, then by a stable key (name attribute, then id) saved with the step, then by the one visible text field whose placeholder starts with the same first word. Inputs with role combobox or searchbox count as text fields in the recorder and replay. Step text the helper sees is unchanged.

## Root cause
`findByRoleName` matched only the spoken name; role combobox was not recognised as a text role by the fallback.

## Tests
`apps/screen-helper/src/field-match.test.ts` (placeholder differs between teach and replay).

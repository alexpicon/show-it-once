# Layout: tasks

- [ ] 1. Top line and About. Test: `web/src/layout-top.test.ts` (sentence, keys line, safety lines only inside About).
- [ ] 2. Two columns. Test: `web/src/layout-columns.test.ts` (DOM order and grid CSS, status right before the demo page, 800px rule, iframe height, no fixed widths).
- [ ] 3. Arm jobs in the same spot. Test: `web/src/layout-arm.test.ts` (clip shown during arm step with badge, page back after, also after STOP).
- [ ] 4. One log. Test: `web/src/layout-log.test.ts` (exactly one log, titled with job name, old heading gone).
- [ ] 5. Teaching state. Test: `web/src/layout-teach.test.ts` (closed details, banner, count, cancel discards, save speaks and highlights once, hide tool in the check-fail section, Space/Escape after).
- [ ] 6. Switch setup. Test: `web/src/switch-setup.test.ts` (fake clock: 5 cues, gaps 1.5 to 3 s, missed cue 5000, spoken result, Escape keeps old time, localStorage, Space/Escape after).

# Round 2 fixes: design

1. Shipped arm skills become `move` steps with a 5-joint `path` and a `grip` step with `close: true`. `press` leaves `DEFAULT_OWNERS`. A pytest contract test loads `web/src/skills/arm-*.json` and `CALL_FOR_HELP`'s arm step and runs each through `Service.validate_step`. "Call for help" no longer has an arm step; its arm press is a `move` step reusing the recorded call-button clip (`s2`).
2. `CALL_FOR_HELP` step order: c1, c2, then the arm move. The engine checks each step right before running it, so a failed Join check stops before any arm run().
3. The chime context gets `state`, a gain `setValueAtTime/linearRampToValueAtTime` ramp, and a `stopped` flag set by stop() so run() bails out after `await resume()`.
4. `Skill.kind` gains `other` for single adapters outside arm and screen. The chime job and scaffold template use it. The router-only check in app.ts looks at `other`.
5. Delete the hook JSON. Add steering with `inclusion: manual`. Docs say "run /new-adapter in Kiro chat".
6. `new-adapter.sh` sets a `trap` after `mkdir` that removes `$dir` unless the script reaches the end. Test: a package.json that is not valid JSON makes the node step fail.

# Build your own adapter

An adapter is how Show It Once touches one kind of world: a robot arm, a web page, a speaker, a lamp. You write four methods. The skeleton does everything else: the menu, the scanning, the speech, STOP, the timeouts and the safety rules. **Don't write safety in your adapter.**

## the 4 methods

```ts
interface Adapter {
  record(): Promise<Step[]>;                  // watch someone do the job once, hand back the steps
  check(step: Step): Promise<CheckResult>;    // is the world how it was when we taught this?
  run(step: Step): Promise<void>;             // do the step
  stop(): Promise<void>;                      // stop now, from any state
}
type CheckResult = { ok: true } | { ok: false; reason: string };
```

The skeleton calls `check(step)` before **every** step. Only if it says ok does it call `run(step)`. STOP calls `stop()`, even in the middle of a `run()`.

## the skill format

One format for every adapter. Saved as JSON:

```json
{
  "version": 1, "id": "lamp-on", "name": "Lamp on", "spokenLabel": "Turn the lamp on",
  "kind": "other",
  "steps": [{ "id": "s1", "action": "toggle", "params": { "which": "desk" }, "expect": { "state": "off" } }]
}
```

- `action` is the verb your adapter owns (`click`, `move`, `alert`...).
- `params` is how to do it. `expect` is what `check()` compares against.
- `kind` is `arm`, `screen`, `mixed` or `other`. `mixed` only when the job uses more than one adapter. A single new adapter uses `other`.

## check() gives a reason in plain words

If the world doesn't match, return `{ ok: false, reason }`. The skeleton speaks the reason out loud and stops. Never guess, never "try anyway".

- Good: "I can't find Join." "The clock isn't on its spot." "I can't play sound."
- Bad: "Error 4", "step s2 failed", "element not found: #btn-3".

Say what's wrong in one short sentence, like you'd say it to a person. No step ids, no codes.

## a tiny example

```ts
export class LampAdapter implements Adapter {
  constructor(private lamp: { on: boolean; set(on: boolean): void }) {}
  async record() { throw new Error('Teaching is not built for the lamp yet.'); }
  async check(step: Step): Promise<CheckResult> {
    if (step.action !== 'toggle') return { ok: false, reason: `I don't know how to do "${step.action}".` };
    return this.lamp.on === (step.expect.state === 'on')
      ? { ok: true }
      : { ok: false, reason: 'The lamp is not how I learned it.' };
  }
  async run(step: Step) { this.lamp.set(!this.lamp.on); }
  async stop() {}
}
```

## start from the scaffold

Run the **New adapter** hook in Kiro (or `.kiro/hooks/scripts/new-adapter.sh lamp toggle`). It makes `apps/lamp/` with an adapter, a skill-format test and a `package.json`, and adds it to the npm workspaces. Then run `npm install`.

To use it in a mixed job, give it a name in the `RoutingAdapter` map and add your action to the owners map (`skeleton/src/routing-adapter.ts`). One Engine runs the whole job, and STOP reaches every adapter.

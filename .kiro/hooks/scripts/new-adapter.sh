#!/bin/zsh
# Scaffolds apps/<name>/ with an adapter, a skill-format test and a package.json,
# and adds it to the root npm workspaces. Usage: new-adapter.sh <name> [action]
# SIO_ROOT overrides the repo root (the tests use it with a temp dir).
set -eu
name="${1:-}"
action="${2:-$name}"
if [[ ! "$name" =~ '^[a-z][a-z0-9-]*$' ]]; then
  echo "Give a name with lowercase letters, digits and dashes, like: new-adapter.sh lamp" >&2; exit 1
fi
if [[ ! "$action" =~ '^[a-z][a-z0-9-]*$' ]]; then
  echo "The action must be lowercase letters, digits and dashes." >&2; exit 1
fi
root="${SIO_ROOT:-$(git rev-parse --show-toplevel)}"
dir="$root/apps/$name"
if [ -e "$dir" ]; then echo "apps/$name already exists. I did not touch it." >&2; exit 1; fi
[ -f "$root/package.json" ] || { echo "No package.json in $root." >&2; exit 1; }
cls="$(print -r -- "$name" | perl -pe 's/(?:^|-)(\w)/\U$1/g')Adapter"
mkdir -p "$dir/src"
# if anything below fails, do not leave a half-made folder behind
trap 'rm -rf "$dir"' EXIT

cat > "$dir/package.json" <<JSON
{
  "name": "@show-it-once/$name",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "test": "vitest run --passWithNoTests",
    "check:adapters": "vitest run --passWithNoTests skill-format"
  }
}
JSON

cat > "$dir/src/adapter.ts" <<TS
import type { Adapter, CheckResult } from '../../../skeleton/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

/** The action this adapter owns. Steps with this action are sent here. */
export const ACTION = '$action';

export class $cls implements Adapter {
  async record(): Promise<Step[]> {
    throw new Error('Teaching is not built for this helper yet.');
  }

  /** Is the world how it was when the step was taught? Say why in plain words if not. */
  async check(step: Step): Promise<CheckResult> {
    if (step.action !== ACTION) return { ok: false, reason: \`I don't know how to do "\${step.action}".\` };
    return { ok: true };
  }

  async run(step: Step): Promise<void> {
    void step; // do the step here
  }

  /** Must work any time, even in the middle of run(). */
  async stop(): Promise<void> {}
}
TS

cat > "$dir/src/skill-format.test.ts" <<TS
import { describe, it, expect } from 'vitest';
import { $cls, ACTION } from './adapter.js';
import { loadSkill, saveSkill, type Skill } from '../../../skeleton/src/skill.js';

describe('$name adapter and the shared skill format', () => {
  const skill: Skill = {
    version: 1, id: '$name-1', name: '$name', spokenLabel: '$name', kind: 'other',
    steps: [{ id: 's1', action: ACTION, params: {}, expect: {} }],
  };
  it('a skill with this adapter\'s action saves and loads unchanged', () => {
    expect(loadSkill(saveSkill(skill))).toEqual({ ok: true, skill });
  });
  it('check() accepts its own action and gives a plain reason for another', async () => {
    const a = new $cls();
    expect(await a.check(skill.steps[0])).toEqual({ ok: true });
    const bad = await a.check({ ...skill.steps[0], action: 'nope' });
    expect(bad.ok).toBe(false);
  });
});
TS

# add to the workspaces (kept in order, no duplicates)
SIO_PKG="$root/package.json" SIO_WS="apps/$name" node -e '
const fs=require("fs");const p=process.env.SIO_PKG;const j=JSON.parse(fs.readFileSync(p,"utf8"));
if(!j.workspaces.includes(process.env.SIO_WS)) j.workspaces.push(process.env.SIO_WS);
fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n");'
trap - EXIT
echo "Made apps/$name. Next: run npm install, fill in check() and run(), add '$action' to the owners map in RoutingAdapter."

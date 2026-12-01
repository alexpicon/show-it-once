#!/bin/zsh
# PreToolUse hook: before a git commit runs, scan changed files for secrets.
# Exit 2 to block the tool call if a secret pattern is found.
set -u
root="$(git rev-parse --show-toplevel 2>/dev/null)"
[ -n "$root" ] || root="$PWD"
event=$(cat)
cmd=$(print -r -- "$event" | perl -0777 -ne 'if (/"(?:command|cmd)"\s*:\s*"((?:[^"\\]|\\.)*)"/s) { $x=$1; $x=~s/\\n/\n/g; print $x }')
if ! print -r -- "$cmd" | grep -qE 'git( +[a-z-]+)* +commit|git +commit'; then
  exit 0
fi
cd "$root" || exit 0
# Files about to be committed (staged, or tracked-modified if nothing staged).
files=$(git diff --cached --name-only 2>/dev/null)
[ -n "$files" ] || files=$(git diff --name-only 2>/dev/null)
[ -n "$files" ] || files=$(git ls-files 2>/dev/null)
patterns='(AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*["'"'"'][A-Za-z0-9_-]{16,})'
found=0
while IFS= read -r f; do
  [ -n "$f" ] && [ -f "$f" ] || continue
  case "$f" in node_modules/*|.venv/*|dist/*) continue ;; esac
  if grep -nE "$patterns" "$f" >/dev/null 2>&1; then
    echo "SECRET FOUND in $f:" >&2
    grep -nE "$patterns" "$f" | head -3 >&2
    found=1
  fi
done <<< "$files"
if [ "$found" = 1 ]; then
  echo "Commit blocked: possible secret detected. Move it to a gitignored .env and try again." >&2
  exit 2
fi
exit 0

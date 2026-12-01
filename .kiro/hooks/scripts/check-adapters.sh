#!/bin/zsh
# PostFileSave hook for skeleton/src/skill*.ts changes:
# verify both adapters still match the shared skill format.
# Runs the `check:adapters` script (skill-format conformance tests) in each
# workspace; missing scripts are skipped so this works before they exist.
set -u
root="$(git rev-parse --show-toplevel 2>/dev/null)"
[ -n "$root" ] || root="$PWD"
cd "$root" || exit 1
fail=0
for ws in skeleton apps/arm-helper apps/screen-helper apps/help-chime; do
  if [ -f "$ws/package.json" ] && grep -q '"check:adapters"' "$ws/package.json"; then
    echo "Checking $ws against the skill format..."
    npm run --silent check:adapters -w "$ws" || { echo "FAIL: $ws no longer matches the skill format"; fail=1; }
  else
    echo "SKIP: no check:adapters script in $ws yet"
  fi
done
exit $fail

#!/bin/zsh
# PostFileSave hook: run the tests of the npm workspace the saved .ts file belongs to.
# Receives event JSON (with the saved file path) on stdin.
set -u
root="$(git rev-parse --show-toplevel 2>/dev/null)"
[ -n "$root" ] || root="$PWD"
event=$(cat)
# Extract the saved file path from the event JSON (path / file_path / filePath).
file=$(print -r -- "$event" | perl -ne 'print $1 if /"(?:file_path|filePath|path)"\s*:\s*"([^"]+\.ts)"/' | head -1)
[ -n "$file" ] || exit 0
abs="$file"
[[ "$abs" = /* ]] || abs="$root/$abs"
ws=""
case "$abs" in
  */apps/arm-helper/*)    ws="apps/arm-helper" ;;
  */apps/screen-helper/*) ws="apps/screen-helper" ;;
  */apps/help-chime/*)    ws="apps/help-chime" ;;
  */skeleton/*)           ws="skeleton" ;;
  */web/*)                ws="web" ;;
  *)                      ws="" ;;
esac
if [ -z "$ws" ]; then
  echo "Saved .ts file outside any workspace; running root tests."
  cd "$root" && npm test --silent --if-present
  exit $?
fi
echo "Running tests in $ws"
cd "$root" && npm test -w "$ws" --silent --if-present
exit $?

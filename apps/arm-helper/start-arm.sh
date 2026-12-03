#!/bin/bash
# One-command start. ./start-arm.sh (real arm), --fake (no hardware), --check (is the arm OK? never moves).
dir=$(cd "$(dirname "$0")" && pwd)
mode=real; check=()
for a in "$@"; do
  case "$a" in
    --fake) mode=fake ;;
    --check) check=(--check) ;;
    *) echo "I only know --fake and --check." >&2; exit 2 ;;
  esac
done
fail() { echo "$1" >&2; exit 1; }

if [ "$mode" = fake ]; then
  py=${START_ARM_PYTHON:-}
  [ -z "$py" ] && [ -x "$dir/.venv/bin/python" ] && py="$dir/.venv/bin/python"
  [ -z "$py" ] && py=python3
  echo "Starting the fake arm. No hardware is used."
  exec "$py" "$dir/service/server.py" --fake "${check[@]}"
fi

[ -f "$dir/arm.env" ] || fail "I can't find arm.env. Copy arm.env.example to arm.env and fill it in."
set -a; . "$dir/arm.env"; set +a
[ -n "$LEROBOT_PYTHON" ] && [ -x "$LEROBOT_PYTHON" ] || fail "I can't find the LeRobot python. Check LEROBOT_PYTHON in arm.env."
[ -n "$ARM_PORT" ] && [ -e "$ARM_PORT" ] || fail "I can't find the follower port. Plug it in, run ./find-ports.sh, and fix ARM_PORT in arm.env."
if [ ${#check[@]} -eq 0 ]; then
  [ -n "$LEADER_PORT" ] && [ -e "$LEADER_PORT" ] || fail "I can't find the leader port. Plug it in, run ./find-ports.sh, and fix LEADER_PORT in arm.env."
fi
export ARM_PORT LEADER_PORT CAMERA_INDEX
if [ ${#check[@]} -gt 0 ]; then echo "Checking the arm. It may go loose for a second. It won't move on its own."
else echo "Starting the real arm on $ARM_PORT. Open arm.html. Keep a hand on the power switch."; fi
exec "$LEROBOT_PYTHON" "$dir/service/server.py" "${check[@]}"

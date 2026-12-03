#!/bin/bash
# Lists the USB serial ports. It only lists names; it never opens one.
shopt -s nullglob
ports=(/dev/cu.usbmodem*)
if [ ${#ports[@]} -eq 0 ]; then
  echo "I see no arm ports. Plug the arms in and run me again."
  exit 0
fi
printf '%s\n' "${ports[@]}"
echo "Unplug one arm and run me again to tell them apart."

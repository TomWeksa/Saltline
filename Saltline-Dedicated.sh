#!/bin/sh
# The browser is only the control panel. Leave this process running.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' 'Install Node.js 22 or newer, then open this launcher again.' >&2
  exit 1
fi
exec node launch/watch.js --launch

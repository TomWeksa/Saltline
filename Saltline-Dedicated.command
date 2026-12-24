#!/bin/sh
# Finder may not inherit the PATH configured by an interactive shell.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
exec /bin/sh "$(dirname "$0")/Saltline-Dedicated.sh"

#!/usr/bin/env bash
# Amiyo Studio on Android, inside Termux
#   curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install-android.sh | bash
set -eu
command -v pkg >/dev/null 2>&1 || { echo "✗ This is for Termux on Android. On a computer use install.sh instead." >&2; exit 1; }
for tool in git curl; do command -v "$tool" >/dev/null 2>&1 || pkg install -y "$tool"; done
command -v node >/dev/null 2>&1 || pkg install -y nodejs
# the rest is the same as on a computer
if [ -f "./install.sh" ] && [ -f "./bin/cli.js" ]; then exec bash ./install.sh "$@"; fi
curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.sh | bash -s -- "$@"

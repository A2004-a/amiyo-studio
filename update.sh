#!/usr/bin/env bash
# Amiyo Studio: get the latest version (macOS, Linux, WSL, Android)
#   curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/update.sh | bash
# Your own changes are never overwritten: if there are any, it stops and says so.
set -eu
ok()  { printf '✓ %s\n' "$1"; }
die() { printf '✗ %s\n' "$1" >&2; exit 1; }
is_studio() { [ -f "$1/index.html" ] && [ -f "$1/bin/cli.js" ]; }

if is_studio "$PWD"; then DIR="$PWD"; elif is_studio "$HOME/.amiyo-studio"; then DIR="$HOME/.amiyo-studio"
else die "Amiyo Studio is not installed. Install it with: curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.sh | bash"; fi

# the installed copy knows how to update itself
if [ -f "$DIR/terminal/commands/update.js" ] && command -v node >/dev/null 2>&1; then exec node "$DIR/bin/cli.js" update "$@"; fi

# older copies, or no Node.js
command -v git >/dev/null 2>&1 && [ -d "$DIR/.git" ] || die "This old copy cannot update itself. Rename $DIR, then install again."
[ -z "$(git -C "$DIR" status --porcelain)" ] || die "You changed files in $DIR, so nothing was updated. Commit them first."
[ "$(git -C "$DIR" rev-parse --abbrev-ref HEAD)" = main ] || die "$DIR is not on the main branch, so nothing was updated."
git -C "$DIR" fetch --quiet origin main || die "GitHub could not be reached, so nothing was changed."
git -C "$DIR" merge --ff-only --quiet FETCH_HEAD || die "Your copy has commits that GitHub does not have, so nothing was updated."
ok "Up to date. Open it with: amiyo"

#!/usr/bin/env bash
# Amiyo Studio: install (or open) it with one command, on macOS, Linux, WSL and Android (Termux)
#   curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.sh | bash
# AMIYO_NO_LAUNCH=1 installs without opening it.
set -eu

REPO="${AMIYO_REPO_URL:-https://github.com/A2004-a/amiyo-studio.git}"
ZIP="${AMIYO_UPDATE_ZIP:-https://github.com/A2004-a/amiyo-studio/archive/refs/heads/main.zip}"
HOME_DIR="$HOME/.amiyo-studio"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; B=$'\033[36m'; N=$'\033[0m'; else G=; Y=; R=; B=; N=; fi
ok()   { printf '%s✓%s %s\n' "$G" "$N" "$1"; }
info() { printf '%s›%s %s\n' "$B" "$N" "$1"; }
warn() { printf '%s!%s %s\n' "$Y" "$N" "$1"; }
die()  { printf '%s✗%s %s\n' "$R" "$N" "$1" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
is_studio() { [ -f "$1/index.html" ] && [ -f "$1/bin/cli.js" ]; }
version_of() { sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$1/package.json" 2>/dev/null | head -n 1; }

# inside a downloaded or cloned copy: use that one, and never change its files
if is_studio "$PWD"; then DIR="$PWD"; MINE=1; else DIR="$HOME_DIR"; MINE=0; fi

case "${1:-}" in
  -v|--version|version)
    if is_studio "$DIR"; then echo "Amiyo Studio v$(version_of "$DIR")"; else echo "Amiyo Studio is not installed."; fi
    exit 0 ;;
esac

if [ "$MINE" = 1 ]; then
  ok "Using this folder: $DIR"
elif is_studio "$DIR"; then
  ok "Already installed: v$(version_of "$DIR")"
  if [ -d "$DIR/.git" ] && have git; then
    if [ -n "$(git -C "$DIR" status --porcelain 2>/dev/null)" ]; then warn "You changed files in $DIR, so it was not updated."
    elif git -C "$DIR" fetch --quiet origin main 2>/dev/null && git -C "$DIR" merge --ff-only --quiet FETCH_HEAD 2>/dev/null; then ok "Up to date: v$(version_of "$DIR")"
    else warn "It could not be updated now. The installed version still works."; fi
  fi
else
  [ ! -e "$DIR" ] || [ -z "$(ls -A "$DIR" 2>/dev/null)" ] || die "$DIR already exists and holds something else. Move it away, then run this again."
  info "Downloading Amiyo Studio…"
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  if ! { have git && git clone --quiet --depth 1 --branch main "$REPO" "$TMP/new" 2>/dev/null; }; then
    have curl && have unzip || die "This needs git, or curl and unzip."
    rm -rf "$TMP/new"; mkdir "$TMP/x"
    curl -fsSL "$ZIP" -o "$TMP/new.zip" || die "The download failed. Check your internet connection and run this again."
    unzip -q "$TMP/new.zip" -d "$TMP/x" || die "The download is damaged. Run this again."
    mv "$TMP/x"/* "$TMP/new"
  fi
  is_studio "$TMP/new" || die "The download is not complete. Run this again in a few minutes."
  [ ! -d "$DIR" ] || rmdir "$DIR"
  mv "$TMP/new" "$DIR"
  ok "Installed v$(version_of "$DIR") in $DIR"
fi

if ! have node; then
  if have pkg && [ -n "${TERMUX_VERSION:-}" ]; then info "Installing Node.js…"; pkg install -y nodejs; fi
fi
if ! have node; then
  warn "Node.js is not installed, so the \"amiyo\" command cannot work yet. Get it from https://nodejs.org and run this again."
  [ "${AMIYO_NO_LAUNCH:-}" = 1 ] && exit 0
  info "Opening the editor in your browser."
  if have open; then open "$DIR/index.html"; elif have xdg-open; then xdg-open "$DIR/index.html"; else echo "Open this file in your browser: $DIR/index.html"; fi
  exit 0
fi

if [ -f "$DIR/terminal/cli.js" ]; then node "$DIR/bin/cli.js" setup || true
else mkdir -p "$HOME/.local/bin"; chmod +x "$DIR/bin/cli.js"; ln -sf "$DIR/bin/cli.js" "$HOME/.local/bin/amiyo"; fi

[ "${AMIYO_NO_LAUNCH:-}" = 1 ] && exit 0
info "Opening Amiyo Studio…"
exec node "$DIR/bin/cli.js" "$@"

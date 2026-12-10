#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${PROJECT_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
source "$SCRIPT_DIR/common.sh"

OPENWRT_DIR="${1:-${OPENWRT_DIR:-}}"
[ -n "$OPENWRT_DIR" ] || die "Usage: $0 <openwrt-dir>"
need_dir "$OPENWRT_DIR"

SRC="$PROJECT_DIR/files"
DST="$OPENWRT_DIR/files"
[ -d "$SRC" ] || { warn "No overlay directory: $SRC"; exit 0; }

mkdir -p "$DST"
rsync -a "$SRC"/ "$DST"/
chmod 0755 "$DST/usr/bin"/* 2>/dev/null || true
chmod 0755 "$DST/etc/hotplug.d/usb"/* 2>/dev/null || true

log "Staged overlay into $DST"
find "$DST" -type f -printf '  %P\n' | sort

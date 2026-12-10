#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${PROJECT_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
source "$SCRIPT_DIR/common.sh"

OPENWRT_DIR="${1:-${OPENWRT_DIR:-}}"
[ -n "$OPENWRT_DIR" ] || die "Usage: $0 <openwrt-dir>"
need_dir "$OPENWRT_DIR"

FEEDS_CONF="$OPENWRT_DIR/feeds.conf.default"
need_file "$FEEDS_CONF"

incoming="$(mktemp)"
merged="$(mktemp)"
trap 'rm -f "$incoming" "$merged"' EXIT

: > "$incoming"
for f in "$PROJECT_DIR/feeds/third-party.feeds" "$PROJECT_DIR/feeds/custom.feeds"; do
  [ -f "$f" ] && cat "$f" >> "$incoming"
done

log "Merging feeds:"
sed 's/^/  /' "$incoming"

cat "$FEEDS_CONF" "$incoming" | awk '
function trim(s) { sub(/^[[:space:]]+/, "", s); sub(/[[:space:]]+$/, "", s); return s }
function url(line, p, u) { split(line, p, /[[:space:]]+/); u=p[3]; sub(/;.*/, "", u); return u }
{
  line=trim($0)
  if (line=="" || line ~ /^#/) next
  split(line, p, /[[:space:]]+/)
  if (p[1] !~ /^src-/ || p[2]=="" || p[3]=="") {
    print "Skipping invalid feed line: " line > "/dev/stderr"
    next
  }
  n=p[2]; u=url(line)
  if (seen_n[n] || seen_u[u]) { print "Skipping duplicate feed: " line > "/dev/stderr"; next }
  seen_n[n]=1; seen_u[u]=1
  print line
}' > "$merged"

cp "$merged" "$FEEDS_CONF"
log "Final feeds.conf.default:"
sed 's/^/  /' "$FEEDS_CONF"

#!/usr/bin/env bash
set -euo pipefail

log()  { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

need_dir() {
  [ -d "$1" ] || die "Directory not found: $1"
}

need_file() {
  [ -f "$1" ] || die "File not found: $1"
}

#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  printf 'Usage: %s <new-project-directory>\n' "$0"
  printf 'Create a new Git repository from the committed template at HEAD.\n'
  [ "$#" -eq 1 ] && exit 0
  exit 1
fi

source_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
destination=$1
if [ -e "$destination" ] || [ -L "$destination" ]; then
  printf 'Destination already exists: %s\n' "$destination" >&2
  exit 1
fi

# Archive tracked files only: no local database, build products, or Git history.
# Write the archive before creating the destination so archive failures are visible.
archive=$(mktemp "${TMPDIR:-/tmp}/pocketbase-template.XXXXXX")
trap 'rm -f "$archive"' EXIT HUP INT TERM
git -C "$source_dir" archive --format=tar HEAD > "$archive"
mkdir -p -- "$destination"
tar -xf "$archive" -C "$destination"
git -C "$destination" init -b main
git -C "$destination" add -A
printf '\nProject created at %s. Files are staged; create your first commit with:\n' "$destination"
printf '  git -C "%s" commit -m "Start app from PocketBase template"\n' "$destination"

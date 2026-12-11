#!/usr/bin/env bash
# Build the zip for Netlify's "Drop files to deploy": the site files only, plus a copy of
# .well-known/ as well-known/ (drops skip dot-folders; _redirects maps the old path to it).
# Usage: tools/make_drop_zip.sh [output.zip]   (default: ../sillage-site.zip)
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(realpath -m "${1:-../sillage-site.zip}")"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
tar --exclude=.git --exclude=node_modules --exclude=tests --exclude=tools --exclude=data/batches \
    --exclude='*.zip' --exclude=CLAUDE.md --exclude=devpost -cf - . | tar -xf - -C "$stage"
cp -r .well-known "$stage/well-known"
rm -f "$out"
(cd "$stage" && zip -qr "$out" .)
echo "Wrote $out"

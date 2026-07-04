#!/usr/bin/env bash
# Pack the extension into a zip suitable for:
#   - GitHub Releases
#   - Edge Add-ons (upload .zip)
#   - Firefox AMO (upload .zip — signed into .xpi by AMO)
#
# Chrome Web Store also accepts the same .zip but this project doesn't publish there.

set -euo pipefail

cd "$(dirname "$0")"

VERSION=$(node -e "console.log(require('./manifest.json').version)")
NAME="zai-usage-helper"
OUT_DIR="dist"
OUT="${OUT_DIR}/${NAME}-${VERSION}.zip"

mkdir -p "$OUT_DIR"
rm -f "$OUT"

# Include only files the extension needs at runtime.
zip -r "$OUT" \
  manifest.json \
  LICENSE \
  README.md \
  src/ \
  icons/ \
  -x '*.DS_Store' '*/.DS_Store'

echo
echo "Built: $OUT"
unzip -l "$OUT" | head -40

#!/usr/bin/env bash
# Builds dist/chat-optimizer-for-linkedin-<version>.zip from the extension/ folder.
# The same zip can be uploaded to the Chrome Web Store or attached to a GitHub release.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' extension/manifest.json | head -n1)
out="dist/chat-optimizer-for-linkedin-${version}.zip"
mkdir -p dist
rm -f "$out"
(cd extension && zip -qr "../$out" . -x '.*' -x '*/.*')
echo "Built $out"

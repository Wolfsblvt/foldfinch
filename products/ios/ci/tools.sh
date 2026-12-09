#!/usr/bin/env bash
# Install the digest-pinned XcodeGen release that turns project.yml into an Xcode project.
set -euo pipefail

version=2.49.0
sha256=ae5598b33a19ad1e23e775d6648f97375c3529c970905f489358a21055b65e53
work="$RUNNER_TEMP/xcodegen"
mkdir -p "$work"
curl --fail --silent --show-error --location --max-time 120 \
  "https://github.com/yonaskolb/XcodeGen/releases/download/$version/xcodegen.zip" --output "$work/xcodegen.zip"
echo "$sha256  $work/xcodegen.zip" | shasum -a 256 --check --quiet
unzip -q "$work/xcodegen.zip" -d "$work"
echo "$work/xcodegen/bin" >> "$GITHUB_PATH"

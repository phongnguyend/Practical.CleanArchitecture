#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE/src/Mobiles/tests/maestro"
: "${E2E_USERNAME:?Run prepare-ci-auth.py first}"
: "${E2E_PASSWORD:?Run prepare-ci-auth.py first}"
: "${MAESTRO_APP_ID:?Run the startup check first}"
export MAESTRO_CLI_NO_ANALYTICS=1
# Keep credentials scoped to login. Maestro can echo interpolated input.
if ! MAESTRO_USERNAME="$E2E_USERNAME" MAESTRO_PASSWORD="$E2E_PASSWORD" \
  maestro --device "$SIMULATOR_UDID" test login.yaml >/dev/null 2>&1; then
  echo "::error::Sign-in failed. Check the seeded account and the mobile OIDC callback."
  exit 1
fi
unset E2E_USERNAME E2E_PASSWORD
echo "### Authenticated iOS tests" >> "$GITHUB_STEP_SUMMARY"
export MAESTRO_SCREENSHOTS="${SCREENSHOT_MODE:-failures}"
for flow in features/*.yaml; do
  name=$(basename "$flow" .yaml)
  echo "Running $name"
  # Keep raw Maestro output separate from the curated screenshots.
  output="$RUNNER_TEMP/maestro-output/$name"
  mkdir -p "$output"
  if maestro --device "$SIMULATOR_UDID" test --test-output-dir "$output" "$flow" >/dev/null 2>&1; then
    echo "- Passed $name" >> "$GITHUB_STEP_SUMMARY"
  else
    if [[ "$MAESTRO_SCREENSHOTS" != none && "$name" != diagnostics ]]; then
      xcrun simctl io "$SIMULATOR_UDID" screenshot "$RUNNER_TEMP/ios-screens/failures/$name.png" || true
    fi
    echo "- Failed $name" >> "$GITHUB_STEP_SUMMARY"
    echo "::error::Maestro failed in $flow"
    exit 1
  fi
done

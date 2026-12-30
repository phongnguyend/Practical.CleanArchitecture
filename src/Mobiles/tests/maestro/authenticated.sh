#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE/src/Mobiles/tests/maestro"
: "${E2E_USERNAME:?Run prepare-ci-auth.py first}"
: "${E2E_PASSWORD:?Run prepare-ci-auth.py first}"
: "${MAESTRO_APP_ID:?Run the startup check first}"
export MAESTRO_CLI_NO_ANALYTICS=1
python3 login.py
unset E2E_USERNAME E2E_PASSWORD
export MAESTRO_SCREENSHOTS="${SCREENSHOT_MODE:-failures}"
# The features share the XCTest driver and return to signed-in Home between tests.
# pipefail preserves CLI failures even if Maestro wrote a passing report.
# Suite mode only emits "Running flow" with verbose logging. Keep the raw
# stream inside the filter and enable it only after unsetting credentials.
maestro --verbose --device "$SIMULATOR_UDID" test \
  --test-output-dir "$RUNNER_TEMP/maestro-output" \
  --format junit --output "$RUNNER_TEMP/features.xml" features 2>&1 |
  python3 feature_report.py

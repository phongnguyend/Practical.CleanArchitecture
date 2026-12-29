#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE/src/Mobiles/tests/maestro"

profile=$(xcrun simctl list devices available -j | python3 select_iphone.py)
read -r model runtime <<< "$profile"
simulator=$(xcrun simctl create "Classified Ads CI" "$model" "$runtime")
trap 'xcrun simctl delete "$simulator"' EXIT
screens="$RUNNER_TEMP/ios-screens"
mkdir -p "$screens/startup" "$screens/failures"
echo "Booting $model on $runtime"
xcrun simctl bootstatus "$simulator" -b
echo "Installing $MAESTRO_APP_ID"
xcrun simctl install "$simulator" "$GITHUB_WORKSPACE/$APP_PATH"
xcrun simctl get_app_container "$simulator" "$MAESTRO_APP_ID" app

# Capture only the signed-out screen. Never publish Maestro logs or login screenshots.
export MAESTRO_CLI_NO_ANALYTICS=1
python3 startup.py "$simulator" "$screens/failures" "${SCREENSHOT_MODE:-failures}"
echo "Verified the signed-out screen"
if [[ "${SCREENSHOT_MODE:-failures}" == all ]]; then
  python3 screenshot.py "$simulator" "$screens/startup/sign-in.png"
fi
echo "MAESTRO_APP_ID=$MAESTRO_APP_ID" >> "$GITHUB_ENV"
echo "SIMULATOR_UDID=$simulator" >> "$GITHUB_ENV"
trap - EXIT

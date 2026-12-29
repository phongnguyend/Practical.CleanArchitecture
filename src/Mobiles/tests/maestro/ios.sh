#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE/src/Mobiles/tests/maestro"

profile=$(xcrun simctl list devices available -j | python3 -c '
import json
import sys

devices = json.load(sys.stdin)["devices"]
phones = [(tuple(map(int, runtime.split("iOS-")[1].split("-"))), device["deviceTypeIdentifier"], runtime)
          for runtime, entries in devices.items() if ".iOS-" in runtime
          for device in entries if device["name"].startswith("iPhone")]
if not phones:
    raise SystemExit("No available iPhone simulator for the selected Xcode")
print(*max(phones)[1:])
')
read -r model runtime <<< "$profile"
simulator=$(xcrun simctl create "Classified Ads CI" "$model" "$runtime")
trap 'xcrun simctl delete "$simulator"' EXIT
screens="$RUNNER_TEMP/ios-screens"
mkdir -p "$screens/startup" "$screens/failures"
xcrun simctl bootstatus "$simulator" -b
if [[ -n "${IOS_BACKEND_CERT:-}" ]]; then
  xcrun simctl keychain "$simulator" add-root-cert "$IOS_BACKEND_CERT"
fi
xcrun simctl install "$simulator" "$GITHUB_WORKSPACE/$APP_PATH"
xcrun simctl get_app_container "$simulator" "$MAESTRO_APP_ID" app

# Capture only the signed-out screen. Never publish Maestro logs or login screenshots.
export MAESTRO_CLI_NO_ANALYTICS=1
if ! maestro --device "$simulator" test startup.yaml; then
  if [[ "${SCREENSHOT_MODE:-failures}" != none ]]; then
    xcrun simctl io "$simulator" screenshot "$screens/failures/startup.png" || true
  fi
  exit 1
fi
if [[ "${SCREENSHOT_MODE:-failures}" == all ]]; then
  xcrun simctl io "$simulator" screenshot "$screens/startup/sign-in.png"
fi
echo "MAESTRO_APP_ID=$MAESTRO_APP_ID" >> "$GITHUB_ENV"
echo "SIMULATOR_UDID=$simulator" >> "$GITHUB_ENV"
trap - EXIT

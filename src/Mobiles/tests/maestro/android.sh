#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE/src/Mobiles/tests/maestro"
screens="$RUNNER_TEMP/android-screens"
apks=("$RUNNER_TEMP"/apk/*.apk)
if [[ ${#apks[@]} != 1 || ! -f "${apks[0]}" ]]; then
  echo "::error::Expected one Android APK"
  exit 1
fi

# A disposable API 33 Google APIs emulator. Overlay its trust store in memory
# so Chrome and the unmodified applications see the same localhost certificate.
if [[ $AUTHENTICATED == true ]]; then
  [[ $GITHUB_ACTIONS == true && $(adb shell getprop ro.kernel.qemu) == 1 ]]
  cert="$RUNNER_TEMP/localhost.crt"
  hash=$(openssl x509 -in "$cert" -subject_hash_old -noout)
  adb root
  adb wait-for-device
  adb push "$cert" "/data/local/tmp/$hash.0"
  adb shell "set -e
    test \$(id -u) = 0
    stop
    store=/system/etc/security/cacerts
    mkdir /data/local/tmp/roots
    cp \$store/* /data/local/tmp/roots/
    mount -t tmpfs tmpfs \$store
    cp /data/local/tmp/roots/* \$store/
    cp /data/local/tmp/$hash.0 \$store/
    chmod 644 \$store/*
    chcon u:object_r:system_file:s0 \$store/*
    start"
  timeout 120 adb shell 'until pm path android 2>/dev/null | grep -q package; do sleep 2; done'
  if ! adb shell pm path com.android.chrome | grep -q package; then
    echo "::error::Chrome missing from emulator"
    exit 1
  fi
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard
  adb shell 'echo "chrome --disable-fre --no-first-run --disable-default-browser-promo" > /data/local/tmp/chrome-command-line'
  adb shell am set-debug-app --persistent com.android.chrome
  for port in 44312 44367; do
    adb reverse "tcp:$port" "tcp:$port"
  done
fi

adb install -r "${apks[0]}"
adb shell pm path "$MAESTRO_APP_ID" | grep -q package
echo "Checking signed-out workspace"
if ! timeout 240 maestro test startup.yaml; then
  if [[ $SCREENSHOT_MODE != none ]]; then
    mkdir -p "$screens/failures"
    adb exec-out screencap -p > "$screens/failures/startup.png"
  fi
  exit 1
fi
if [[ $SCREENSHOT_MODE == all ]]; then
  mkdir -p "$screens/startup"
  adb exec-out screencap -p > "$screens/startup/sign-in.png"
fi
if [[ $AUTHENTICATED != true ]]; then
  exit 0
fi

echo "Signing in through OpenIddict"
MOBILE_PLATFORM=android python3 login.py
unset E2E_USERNAME E2E_PASSWORD
export MAESTRO_SCREENSHOTS="$SCREENSHOT_MODE"
timeout 25m maestro --verbose test --test-output-dir "$RUNNER_TEMP/maestro-output" \
  --format junit --output "$RUNNER_TEMP/features.xml" features 2>&1 |
  python3 feature_report.py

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
    store=/system/etc/security/cacerts
    mkdir /data/local/tmp/roots
    cp \$store/* /data/local/tmp/roots/
    mount -t tmpfs tmpfs \$store
    cp /data/local/tmp/roots/* \$store/
    cp /data/local/tmp/$hash.0 \$store/
    chmod 644 \$store/*
    chcon u:object_r:system_file:s0 \$store/*"

  # sys.boot_completed can survive a framework restart. Wait for the old
  # system_server to exit, then require unlocked storage in the new one.
  echo "Restarting Android to load the CI certificate"
  timeout 45 adb shell 'set -e
    stop
    while pidof system_server >/dev/null; do sleep 1; done
    start'
  if ! timeout 180 adb shell '
    until [ "$(getprop sys.boot_completed)" = 1 ] &&
          pm path android 2>/dev/null | grep -q "^package:" &&
          settings get global window_animation_scale 2>/dev/null | grep -q "^[0-9]" &&
          am get-started-user-state 0 2>/dev/null | grep -q RUNNING_UNLOCKED; do
      sleep 2
    done'; then
    echo "::error::Android did not finish restarting within 180 seconds"
    adb shell 'getprop sys.boot_completed; service check package; service check settings; am get-started-user-state 0' || true
    exit 1
  fi
  echo "Android restarted and user storage is unlocked"
  if ! adb shell pm path com.android.chrome | grep -q '^package:'; then
    echo "::error::Chrome unavailable after Android restart"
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
export MOBILE_PLATFORM=android
exec bash authenticated.sh

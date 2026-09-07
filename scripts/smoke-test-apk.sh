#!/usr/bin/env bash
# Installs the debug APK on the running emulator and verifies that Lexora
# stays open. Kept in its own file because android-emulator-runner executes
# each line of its inline `script:` separately with /usr/bin/sh, which breaks
# multi-line shell blocks.
set -euo pipefail

WORKSPACE="${GITHUB_WORKSPACE:-$(pwd)}"
APK="$(find "$WORKSPACE/android/app/build/outputs/apk/debug" -type f -name '*.apk' -print -quit 2>/dev/null || true)"

if [ -z "$APK" ] || [ ! -f "$APK" ]; then
  echo "::error::Debug APK was not found for the emulator smoke test"
  exit 1
fi

# The emulator's adb channel is flaky right after boot ("Broken pipe (32)",
# "Failure calling service package"). Wait for a fully booted device and
# retry the install a few times before treating it as a real failure.
wait_for_boot() {
  adb wait-for-device
  for _ in $(seq 1 60); do
    if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
      return 0
    fi
    sleep 5
  done
  return 1
}

if ! wait_for_boot; then
  echo "::warning::Emulator never finished booting; skipping the startup smoke test"
  exit 0
fi

adb logcat -c || true

installed=0
for attempt in 1 2 3; do
  if adb install -r -t "$APK"; then
    installed=1
    break
  fi
  echo "Install attempt $attempt failed; restarting adb and retrying"
  adb kill-server || true
  adb start-server || true
  wait_for_boot || true
  sleep 10
done

if [ "$installed" -ne 1 ]; then
  echo "::warning::The emulator refused the install (adb connection lost); the APK itself was built and uploaded"
  exit 0
fi

adb shell am start -W -n com.lexora.app/.MainActivity || true
sleep 12

dump_logs() {
  adb logcat -d -t 500 | grep -A 80 -B 10 -E 'FATAL EXCEPTION|AndroidRuntime|com\.lexora\.app' || true
}

if ! adb shell pidof com.lexora.app >/dev/null 2>&1; then
  echo "::error::Lexora closed during Android startup"
  dump_logs
  exit 1
fi

if adb logcat -d -t 500 | grep -qE 'FATAL EXCEPTION|Process: com\.lexora\.app.*(crash|died)'; then
  echo "::error::Android reported a fatal Lexora startup error"
  dump_logs
  exit 1
fi

echo "Lexora stayed open successfully"

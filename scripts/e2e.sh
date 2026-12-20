#!/bin/bash
# Runs the Maestro journeys against the live test economies.
#   scripts/e2e.sh [1|2|3|4|5 ...]                  on an Android emulator with PIN 1234; all five by default
#   PLATFORM=ios scripts/e2e.sh [1|2|3|4|5 ...]     on the booted iOS simulator; IOS_DEVICE=<udid> picks one of several
# Needs: maestro on the PATH (or MAESTRO=/path/to/maestro), the app installed, .env.local. Android's journey 5 needs a build made with scripts/debuggable.gradle.
# Journey 6 (moving an economy) needs an empty LOGOS server and its Magic login: see PROGRESS.md.
set -uo pipefail
cd "$(dirname "$0")/.."
PLATFORM=${PLATFORM:-android}
MAESTRO=${MAESTRO:-maestro}
APP=io.ainiro.logoswallet
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=${MAESTRO_DRIVER_STARTUP_TIMEOUT:-180000}
value() { grep "^LOGOS_TEST_$1=" .env.local | cut -d= -f2-; }
COMMON=(-e PIN="${PIN:-1234}" -e ID_A=700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953 -e SERVER_A=https://evangeline-team.us.ainiro.io/magic/modules/logos/v1
  -e ID_B=8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8 -e SERVER_B=https://app.ainiro.io/magic/modules/logos/v1)
OUT=$(mktemp -d)
FACES=
trap 'rm -rf "$OUT"; [ -n "$FACES" ] && kill "$FACES" 2>/dev/null' EXIT
if [ "$PLATFORM" = ios ]; then
  DEVICE=${IOS_DEVICE:-$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1)}
  [ -n "$DEVICE" ] || { echo "Boot an iOS simulator first"; exit 1; }
  # Starts Maestro's test runner without Xcode's debugger, which hangs here. See the file.
  export PATH="$PWD/scripts/ios-runner:$PATH"
  sim() { xcrun simctl spawn "$DEVICE" notifyutil "$@"; }
  sim -s com.apple.BiometricKit.enrollmentChanged 1 && sim -p com.apple.BiometricKit.enrollmentChanged
  # A face that matches, whenever the app asks for one.
  (while true; do sim -p com.apple.BiometricKit_Sim.pearl.match; sleep 2; done) >/dev/null 2>&1 &
  FACES=$!
else
  DEVICE=$(adb devices | awk '/emulator-.*device$/ {print $1; exit}')
  [ -n "$DEVICE" ] || { echo "Start an Android emulator first"; exit 1; }
  export ANDROID_SERIAL=$DEVICE
  # A locked emulator shows Maestro nothing but black.
  adb shell svc power stayon true
  adb shell input keyevent KEYCODE_WAKEUP
  if adb shell dumpsys window | grep -q 'isKeyguardShowing=true'; then
    adb shell wm dismiss-keyguard && sleep 2 && adb shell input text "${PIN:-1234}" && adb shell input keyevent KEYCODE_ENTER && sleep 3
    if adb shell dumpsys window | grep -q 'isKeyguardShowing=true'; then echo "Unlock the emulator first"; exit 1; fi
  fi
fi
failed=0
run() {
  local file=$1
  shift
  # Maestro's debug output can hold the key it typed, so it goes to a folder that is deleted afterwards.
  if "$MAESTRO" --device "$DEVICE" test --debug-output "$OUT" --flatten-debug-output "${COMMON[@]}" "$@" ".maestro/$file" >"$OUT/log" 2>&1; then echo "PASS  $PLATFORM  $file"; else
    echo "FAIL  $PLATFORM  $file"
    grep -E 'FAILED|Assertion|Element not found|Error|Exception' "$OUT/log" | grep -v MIGH | head -5
    failed=1
  fi
}
encoded() { node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"; }
rewrite_android() {
  local db=files/SQLite/logos.db
  adb shell am force-stop $APP
  adb exec-out run-as $APP cat $db >"$OUT/logos.db" && adb exec-out run-as $APP cat $db-wal >"$OUT/logos.db-wal" 2>/dev/null
  npx tsx scripts/test-rewrite.ts "$OUT/logos.db" 2>/dev/null && adb push "$OUT/logos.db" /data/local/tmp/logos.db >/dev/null 2>&1 &&
    adb shell "run-as $APP sh -c 'rm -f $db-wal $db-shm; cat /data/local/tmp/logos.db > $db'; rm /data/local/tmp/logos.db"
}
rewrite_ios() {
  xcrun simctl terminate "$DEVICE" $APP 2>/dev/null
  npx tsx scripts/test-rewrite.ts "$(find "$(xcrun simctl get_app_container "$DEVICE" $APP data)" -name logos.db | head -1)" 2>/dev/null
}

for n in "${@:-1 2 3 4 5}"; do for j in $n; do
  case $j in
    1)
      # Files asks before it replaces the backup of an earlier run, where Maestro can't see the question.
      [ "$PLATFORM" = ios ] && find ~/Library/Developer/CoreSimulator/Devices/"$DEVICE"/data/Containers/Shared -name 'logos-backup-*.lgb' -delete 2>/dev/null
      # On Android the backups of earlier runs pile up in Documents.
      [ "$PLATFORM" = android ] && adb shell 'rm -f /sdcard/Documents/logos-backup-*.lgb'
      run 1-join.yaml ;;
    2) run 2-pay.yaml -e KEY="$(value WALLET_A2_PKCS8)" -e SHOP="$(encoded "$(value FOUNDER_A_PUBLIC)")" ;;
    3) run 3-mint.yaml -e KEY="$(value FOUNDER_A_PKCS8)" -e SHOP="$(value WALLET_A2_PUBLIC)" ;;
    4)
      if npx tsx scripts/test-maker.ts lock "$(value FOUNDER_A_PUBLIC)" "$OUT/deal.json"; then
        npx tsx scripts/test-maker.ts claim "$OUT/deal.json" &
        MAKER=$!
        run 4-trade.yaml -e KEY="$(value FOUNDER_A_PKCS8)" -e DEAL="$(node -p "JSON.parse(require('fs').readFileSync('$OUT/deal.json')).link")"
        [ $failed = 0 ] || kill $MAKER 2>/dev/null
        wait $MAKER 2>/dev/null
      else failed=1; fi ;;
    5) if rewrite_$PLATFORM; then run 5-rewritten.yaml; else echo "FAIL  $PLATFORM  5: could not change the phone's memory"; failed=1; fi ;;
  esac
done; done
exit $failed

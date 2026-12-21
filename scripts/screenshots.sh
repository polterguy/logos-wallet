#!/bin/bash
# Makes the store screenshots, against the live test economies, into screenshots/<device>/.
#   scripts/screenshots.sh                          iPhone, iPad and Android, one after another
#   scripts/screenshots.sh ios-phone ios-tablet     only these
# Devices: IOS_PHONE (default "iPhone 16 Pro Max", 1320 × 2868, Apple's 6.9-inch size) and IOS_TABLET (default
# "iPad Pro 13-inch (M4)", 2064 × 2752) are simulator names; android is the running emulator, unlocked with PIN.
# Each device gets a new wallet, made as a new user makes it, so no test key is needed.
# Needs: maestro on the PATH (or MAESTRO=/path/to/maestro), and the release build installed on each device.
# On Android that build must be made with scripts/debuggable.gradle, as the script marks the backup as saved in the
# app's database. Never ship that build.
set -uo pipefail
cd "$(dirname "$0")/.."
MAESTRO=${MAESTRO:-maestro}
APP=io.ainiro.logoswallet
IOS_PHONE=${IOS_PHONE:-iPhone 16 Pro Max}
IOS_TABLET=${IOS_TABLET:-iPad Pro 13-inch (M4)}
PIN=${PIN:-1234}
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=${MAESTRO_DRIVER_STARTUP_TIMEOUT:-180000}
export PATH="$PWD/scripts/ios-runner:$PATH"
COMMON=(-e PIN="$PIN"
  -e ID_A=700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953 -e SERVER_A=https://evangeline-team.us.ainiro.io/magic/modules/logos/v1
  -e ID_B=8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8 -e SERVER_B=https://app.ainiro.io/magic/modules/logos/v1)
TMP=$(mktemp -d)
FACES=
trap 'rm -rf "$TMP"; [ -n "$FACES" ] && kill "$FACES" 2>/dev/null' EXIT
MARK="insert or replace into settings (key, value) values ('backup-at', strftime('%s', 'now')), ('backup-stale', 'no');"

# Maestro's debug output goes to a folder that is deleted afterwards.
flow() {
  local device=$1 file=$2
  shift 2
  if ! "$MAESTRO" --device "$device" test --debug-output "$TMP/debug" "${COMMON[@]}" "$@" ".maestro/screenshots/$file" >"$TMP/log" 2>&1; then
    echo "FAIL  $file"
    grep -E 'FAILED|Assertion|Element not found|Error|Exception' "$TMP/log" | grep -v MIGH | head -5
    return 1
  fi
}

# Maestro saves screenshots only inside its own output folder, a few folders deep, so they are moved up from there.
capture() {
  local device=$1 folder=$2
  rm -rf "$TMP/out" "screenshots/$folder" && mkdir -p "screenshots/$folder" &&
    flow "$device" 2-capture.yaml --test-output-dir "$TMP/out" &&
    find "$TMP/out" -path '*takeScreenshot*' -name '*.png' -exec mv {} "screenshots/$folder/" \;
}

ios() {
  local name=$1 folder=$2 udid
  udid=$(xcrun simctl list devices available | grep -F "    $name (" | grep -oE '[0-9A-F-]{36}' | head -1)
  [ -n "$udid" ] || { echo "No simulator called $name"; return 1; }
  xcrun simctl boot "$udid" 2>/dev/null
  xcrun simctl bootstatus "$udid" -b >/dev/null
  xcrun simctl get_app_container "$udid" $APP >/dev/null 2>&1 || { echo "Install the release build on $name first"; return 1; }
  xcrun simctl status_bar "$udid" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 \
    --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
  sim() { xcrun simctl spawn "$udid" notifyutil "$@"; }
  sim -s com.apple.BiometricKit.enrollmentChanged 1 && sim -p com.apple.BiometricKit.enrollmentChanged
  # A face that matches, whenever the app asks for one.
  (while true; do sim -p com.apple.BiometricKit_Sim.pearl.match; sleep 2; done) >/dev/null 2>&1 &
  FACES=$!
  local ok=0
  if flow "$udid" 1-setup.yaml; then
    xcrun simctl terminate "$udid" $APP 2>/dev/null
    sqlite3 "$(find "$(xcrun simctl get_app_container "$udid" $APP data)" -name logos.db | head -1)" "$MARK" &&
      capture "$udid" "$folder" && ok=1
  fi
  kill "$FACES" 2>/dev/null
  FACES=
  xcrun simctl status_bar "$udid" clear
  [ $ok = 1 ]
}

android() {
  local serial db=files/SQLite/logos.db
  serial=$(adb devices | awk '/emulator-.*device$/ {print $1; exit}')
  [ -n "$serial" ] || { echo "Start an Android emulator first"; return 1; }
  export ANDROID_SERIAL=$serial
  adb shell svc power stayon true
  adb shell input keyevent KEYCODE_WAKEUP
  demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
  adb shell settings put global sysui_demo_allowed 1
  demo enter
  demo clock -e hhmm 0941
  demo battery -e level 100 -e plugged false
  demo network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4
  demo notifications -e visible false
  local ok=0
  if flow "$serial" 1-setup.yaml; then
    adb shell am force-stop $APP
    if adb exec-out run-as $APP cat $db >"$TMP/logos.db"; then
      adb exec-out run-as $APP cat $db-wal >"$TMP/logos.db-wal" 2>/dev/null
      sqlite3 "$TMP/logos.db" "$MARK" && adb push "$TMP/logos.db" /data/local/tmp/logos.db >/dev/null &&
        adb shell "run-as $APP sh -c 'rm -f $db-wal $db-shm; cat /data/local/tmp/logos.db > $db'; rm /data/local/tmp/logos.db" &&
        capture "$serial" android && ok=1
    else
      echo "Can't reach the app's database: install a build made with scripts/debuggable.gradle"
    fi
  fi
  demo exit
  [ $ok = 1 ]
}

failed=0
for target in "${@:-ios-phone ios-tablet android}"; do for t in $target; do
  case $t in
    ios-phone) ios "$IOS_PHONE" ios-phone ;;
    ios-tablet) ios "$IOS_TABLET" ios-tablet ;;
    android) android ;;
    *) echo "Unknown device: $t" && false ;;
  esac
  if [ $? = 0 ]; then echo "DONE  $t  screenshots/$t"; else echo "FAIL  $t" && failed=1; fi
done; done
exit $failed

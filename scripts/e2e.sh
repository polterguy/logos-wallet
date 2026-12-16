#!/bin/bash
# Runs the Maestro journeys against the live test economies, on one Android emulator with PIN 1234.
#   scripts/e2e.sh [1|2|3|4|5 ...]      all five by default
# Needs: maestro on the PATH (or MAESTRO=/path/to/maestro), the app installed, .env.local. Journey 5 needs a debug build.
# Journey 6 (moving an economy) needs an empty LOGOS server and its Magic login: see PROGRESS.md.
set -uo pipefail
cd "$(dirname "$0")/.."
MAESTRO=${MAESTRO:-maestro}
export MAESTRO_CLI_NO_ANALYTICS=1
value() { grep "^LOGOS_TEST_$1=" .env.local | cut -d= -f2-; }
COMMON=(-e PIN="${PIN:-1234}" -e ID_A=700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953 -e SERVER_A=https://evangeline-team.us.ainiro.io/magic/modules/logos/v1
  -e ID_B=8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8 -e SERVER_B=https://app.ainiro.io/magic/modules/logos/v1)
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
failed=0
run() {
  local file=$1
  shift
  # Maestro's debug output can hold the key it typed, so it goes to a folder that is deleted afterwards.
  if "$MAESTRO" test --debug-output "$OUT" --flatten-debug-output "${COMMON[@]}" "$@" ".maestro/$file" >"$OUT/log" 2>&1; then echo "PASS  $file"; else
    echo "FAIL  $file"
    grep -E 'FAILED|Assertion|Element not found|Error' "$OUT/log" | grep -v MIGH | head -5
    failed=1
  fi
}
encoded() { node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"; }

for n in "${@:-1 2 3 4 5}"; do for j in $n; do
  case $j in
    1) run 1-join.yaml ;;
    2) run 2-pay.yaml -e KEY="$(value WALLET_A2_PKCS8)" -e SHOP="$(encoded "$(value FOUNDER_A_PUBLIC)")" ;;
    3) run 3-mint.yaml -e KEY="$(value FOUNDER_A_PKCS8)" -e SHOP="$(value WALLET_A2_PUBLIC)" ;;
    4)
      if npx tsx scripts/test-maker.ts lock "$(value FOUNDER_A_PUBLIC)" "$OUT/deal.json"; then
        npx tsx scripts/test-maker.ts claim "$OUT/deal.json" &
        run 4-trade.yaml -e KEY="$(value FOUNDER_A_PKCS8)" -e DEAL="$(node -p "JSON.parse(require('fs').readFileSync('$OUT/deal.json')).link")"
        wait
      else failed=1; fi ;;
    5)
      app=io.ainiro.logoswallet
      db=files/SQLite/logos.db
      adb shell am force-stop $app
      adb exec-out run-as $app cat $db >"$OUT/logos.db" && adb exec-out run-as $app cat $db-wal >"$OUT/logos.db-wal" 2>/dev/null
      npx tsx scripts/test-rewrite.ts "$OUT/logos.db" && adb push "$OUT/logos.db" /data/local/tmp/logos.db >/dev/null &&
        adb shell "run-as $app sh -c 'rm -f $db-wal $db-shm; cat /data/local/tmp/logos.db > $db'; rm /data/local/tmp/logos.db" && run 5-rewritten.yaml ;;
  esac
done; done
exit $failed

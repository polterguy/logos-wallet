# Progress

The next session reads this file first, then carries on at "What's left".

## Status

| Step (frontend.md §14)              | State                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Project setup                    | Done on the simulator and emulator. **The test on real phones is yours**: see the checklist below |
| 2. Shared                           | Done                                                                                              |
| 3. Keys                             | Done                                                                                              |
| 4. Onboarding                       | Done                                                                                              |
| 5. Economies and sync               | Done                                                                                              |
| 6. Wallet                           | Done                                                                                              |
| 7. Governance                       | Done                                                                                              |
| 8. Ledger                           | Done                                                                                              |
| 9. Elder tools                      | Done. Never run against a live checkpoint, because neither test server has one                    |
| 10. Exchange                        | Done                                                                                              |
| 11. Charts and game layer           | Done                                                                                              |
| 12. Settings and Operator           | Done. The operator calls have never run against a server: they need a Magic login                 |
| 13. Adaptive layouts and large text | Done. The hinge layout has not been seen on a foldable                                            |
| 14. Maestro journeys                | 1 to 5 pass on Android and iOS. 6 needs a server: see "For Evangeline"                            |

## Decisions

### Evangeline's

- **`app/` and `assets/` live in `src/`** (16 December 2026). This overrides frontend.md §2.1.
- **Inside a feature, only `index.ts` sits at the root.** Everything else has a folder: `screens/`, `components/`, `queries/`, `schemas/`, `hooks/`, `lib/`, `test/` (16 December 2026).

### Packages

- The Expo 58 patch updates of 17 December 2026 are in: expo 58.1.4, expo-router 58.1.1, expo-background-task 58.0.15, expo-task-manager 58.0.16, jest-expo 58.0.17, react-native-worklets 0.13.3. Nothing broke, so nothing was rolled back.
- Claims and refunds show their result on the trade's own screen. frontend.md §11.3 asked for a status screen.
- `victory-native` is 42.0.1, not the latest: 43 and later need the renamed `react-native-skia`, and Expo 58 manages `@shopify/react-native-skia`.
- `@gorhom/bottom-sheet` works with Reanimated 4, so its fallback isn't needed.
- **Added `react-native-quick-crypto`** (and `react-native-quick-base64`, which it needs). frontend.md §5.2 asks for scrypt from `@noble/hashes` in under 3 s. In JavaScript on Hermes it took 29.8 s at N = 65536 in a debug build, and a lower N would weaken every backup. Only scrypt uses it, and a test proves it gives noble's result. AES-GCM is still noble's.
- `msw` is 2.x because 3.x has no CommonJS build for Jest. `tailwind-merge` is 2.x because 3.x is for Tailwind 4. `react-dom` is pinned to match React.
- The npm scripts set `EXPO_NO_DOTENV=1`, so the Expo CLI never loads the test keys.

### Components

The first version had hand-built components, although frontend.md asked for **React Native Reusables**. On 17 December 2026 they were replaced with the library's own, added with its CLI (`components.json`) and restyled with our tokens and glass. All in `src/shared/ui`: text, icon, button, card, input, textarea, label, switch, checkbox, tabs, toggle, toggle group, badge, avatar, alert, progress, skeleton, separator.

To add another: `npx @react-native-reusables/cli@latest add <name>`, then swap its raw colours and bracket values for our tokens. The CLI's `doctor` says the theme, the `cn` helper and some colours are missing. It looks for fixed file names and the colours written out; ours are in `theme.ts`, `src/shared/lib/cn.ts` and the list in `tailwind.config.js`.

These are ours, with the reason:

| Ours                                                                                                                               | Why                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `glass.tsx`                                                                                                                        | frontend.md §11.1                                                                  |
| `sheet.tsx`                                                                                                                        | The library has no bottom sheet. It is on `@gorhom/bottom-sheet`, as the spec says |
| `toast.tsx`                                                                                                                        | The library has no toast                                                           |
| `tab-bar.tsx`                                                                                                                      | frontend.md §11.2                                                                  |
| `pressable.tsx`                                                                                                                    | The shrink under a finger (design.md 6). The library's Button uses it              |
| `theme.ts`                                                                                                                         | The tokens for code that can't use classes, such as charts                         |
| `blocks/charts`, `blocks/ring`, `blocks/qr`                                                                                        | The library has no charts, rings or QR codes                                       |
| `blocks/screen`, `panes`, `grow`, `lock-gate`, `logo`, `balance`                                                                   | The app's frame, its lock, and layout for wide windows and large text              |
| `blocks/action-button`, `app-icon`, `badges`, `notice`, `pickers`, `rows`, `feedback`, `sign-sheet`, `status-screen`, `sync-steps` | Parts of this app, put together from the library's components                      |

Two choices: the library's Input draws no box, because a native text field can't hold glass, so `Control` in `src/shared/forms` draws it. The Progress bar slides instead of growing, because only transforms may be animated.

### Where the docs left room, or disagreed

- **Ledger entries carry no time**, except claims and refunds. The app stores when it first saw an entry, and 0 for those from the first download. History lists those under "Earlier", and charts count them as the starting balance instead of a gain.
- **Balances on screen come from the ledger the phone replayed**, never from `GET wallet`. That call is only a cheap sign that something changed.
- The `economies` table has three more columns: `snapshot` (the accepted state, trusted only if it hashes to `state_hash`), `trusted_from` and `alert`. Without the snapshot, every launch would check every signature again.
- The backup's plaintext has one more field, `economies`, so a restore can add them again. Files without it still open.
- "Update the backup before locking" needs the passphrase, which the app doesn't keep. So the derived backup key is kept in secure storage (`logos.backup`) under the same rule as the main key.
- Auto-signing with a delegate key still asks for Face ID, because §5.1 gives delegate keys the same rule as the main key. The toast says so instead of "without asking".
- Vote toasts show the XP really earned. §9.3 gives 30 XP for the first vote only; the "+50 XP" in §11.3 doesn't match it.
- The passphrase is at least 10 characters (frontend.md), not 12 (mockup).
- Operator appears in Settings only after signing in, so the sign-in link is on the About page. The password is not stored, only the ticket.
- Notifications are a list behind the bell. LOGOS has no push, and no notification package is in the stack.
- "Evidence sent to the elders" became "Evidence shared": the app opens the share sheet and can't know who receives it.
- `GlassNavigationTabBar` can't do the sliding pill and lifted icons of §11.2, so the tab bar is ours, on `<Glass variant="bar">`.
- The strip under the header fades to the background colour. No package in the stack can blur with a mask.
- `expo-hinge` gives the angle and status, not the position §11.6 expects. A half-open hinge with a wide window splits in the middle.
- Three panes start at 1200 wide. At 840 each was too narrow to read.
- `src/shared/sync/` is new: wallet, ledger, governance and exchange all need the sync engine, and a feature can't import another.

## Live results, 16 December 2026

All from the app itself, on the iOS simulator, against both test servers:

- Joined both economies. Each ledger replayed to the server's exact state hash.
- Registered a new wallet in both, received 5.00 TEST and sent 1.25 TEST.
- Proposed a mint of 1.00 TEST with a reason and voted it through: entry 15, supply 1,000,001.00.
- **Traded 1.00 TEST for 0.50 TESTB as maker.** The app claimed its half, then at once claimed the other side's for them. `scripts/test-taker.ts` played the other person.

This left a few throwaway wallets registered in the test economies.

On Android, with Maestro: joined with a new wallet, paid 1.25 TEST, passed another mint of 1.00 TEST, and **traded as taker**. The app collected 0.50 TESTB without asking for a key, and both claim relays had registered the trade.

## Maestro journeys

Run on 17 December 2026 with React Native Reusables in, on the **release builds**, against the live servers.

| Journey                      | Android        | iOS simulator                          | How it differs from frontend.md §14.1                                                                                                                                      |
| ---------------------------- | -------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Join an economy           | Pass           | Pass, and the backup is saved to Files | Opens the economy's link instead of scanning it                                                                                                                            |
| 2. Pay at a shop             | Pass           | Pass                                   | 1.25 TEST, to stay under the limit. Link instead of scan                                                                                                                   |
| 3. Fund a road repair        | Pass           | Pass                                   | One elder, because the live economy has one. Two elders voting is in `govern.test.tsx`                                                                                     |
| 4. Trade through a deal link | Pass, as taker | Pass, as taker                         | A script plays the other side. The app as maker was checked on 16 December                                                                                                 |
| 5. Catch a rewritten history | Pass           | Pass                                   | The phone's memory is changed instead of the server, because a LOGOS server must be a public https host. On Android it needs a build made with `scripts/debuggable.gradle` |
| 6. Move the economy          | **Not run**    | **Not run**                            | Needs an empty LOGOS server and its Magic login. The app's side is tested in `squash.test.ts`                                                                              |

**How Maestro runs on iOS here.** Maestro starts its test runner through Xcode, and Xcode's debugger never attached to it, so the runner hung. That was with macOS 27.2 and Xcode 26.4; Xcode 27.3 has not been tried without the stand-in. `scripts/ios-runner/xcodebuild` starts the same runner with `simctl` instead, and `scripts/e2e.sh` uses it by itself. In journey 1, "Save to Files" and "Save" belong to iOS and are tapped by position, for an iPhone 17 Pro.

**iOS 27.3 with Xcode 27.3.** Also on 17 December 2026: a clean release build, then journeys 1–5 twice on an iPhone 17 Pro simulator, erased before each run. All passed. Earlier that day journey 1 failed twice, because Files is slow to open and save the first time on a phone; the journey now waits for it. Journey 2 failed once, right after importing the key. The cause wasn't found, and it passed in the three runs after that. The table's iOS column is from iOS 26.4. Xcode 27 shows simulators in Device Hub (`open -a DeviceHub`) instead of the Simulator app.

## Bugs found by testing, and fixed

- **On iOS the backup screen could spin forever.** It happened when someone tapped "Save to Files" and closed the share sheet before Files opened, because React Native's `Share` never answers then. All sharing on iOS now goes through `modules/share-sheet`, a small Swift module that always says whether the file was saved. `expo-sharing` always answers too, but not whether the file was saved, so it could have marked a lost backup as saved. Checked on iOS 27.3: closing early, closing without choosing, cancelling in Files, cancelling and then saving, and saving. Closing without choosing failed once on an overloaded Mac, then passed five times; the cause wasn't proven. The same five cases passed on an iPad Pro 13-inch simulator, where the sheet is a pop-up. Journeys 1–5 passed again afterwards.
- **On Android the keyboard covered every sheet with a text field**, its button included, and the bottom of forms. Sheets and forms now stay above it.
- **Release builds could not create a key.** Expo Router loads some routes before `_layout.tsx`, so the random source came too late. It now loads in `src/entry.ts`, before the router. frontend.md §1 says to import it first in `app/_layout.tsx`, which only works in development.
- **Android release builds crashed at launch.** R8 removed a constructor that WorkManager needs. `app.json` has a rule to keep it.
- **The app could say "Nothing left your wallet" when it had.** This happened if a server accepted a payment and went down before the app could check. Now only a clear refusal counts as not sent, and an uncertain trade is never forgotten.
- The app could turn Light by itself while the share sheet was open, and the iOS status bar was dark on dark in release builds.
- With very large text, the Contacts button ran off the screen and tab names broke in the middle. Both now wrap.
- Android: after Back closed the window of an app opened from a link, opening it again showed an empty screen until it was force-closed. The session still said unlocked, so neither the lock nor the app was drawn. A new window now starts locked and asks again.
- Small tablets: beside an elder's three buttons in Govern, the economy switcher was squeezed into a tall, empty pill. The buttons now move to a second line. (Yoga ignores `basis-*` when a row has a single flexible child, so the wrap depends on `min-w-40`.)

## Not tested

- **Real phones.** Everything here ran on simulators and emulators.
- The camera. Codes were opened as links.
- Operator tools, checkpoints, squashes, archives and delegate keys against a live server. Tests cover the elder side with a simulated one.
- A foldable or dual-screen device, and background claims (iOS simulators don't run them).
- How long scrypt takes on a mid-range phone.

## Tests

- `npm test`: the core's 26 vector tests, plus sync, squash recovery, migration, keys, backups, links, errors, portfolio, layouts, and screens for sending, voting, signing, trading and the Verify alert.
- `scripts/e2e.sh`: the Maestro journeys.
- `scripts/record-fixtures.mjs` records the servers' real answers again. It reads no key.

## For Evangeline

1. Run the phone checklist below.
2. For journey 6, set up an empty LOGOS server and give its Magic login, or run it yourself.
3. Check the bundle id `io.ainiro.logoswallet` before the first store build. [docs/release.md](docs/release.md) has the store builds and signing; local Android release builds use the debug key until the upload key is set up.
4. A pending mint stops trades with that economy for as long as the vote is open. `scripts/test-vote.ts` lists and clears test proposals.

## Phone checklist

### Install

Do the checklist on the **release** build: it is what people will get, and three bugs showed only there or only on Android. Use the development build when you want to change code and see it at once. Both have the same app id, so one replaces the other and keeps the wallet. Set a passcode and Face ID or a fingerprint on the phone first.

Run everything in the project folder.

#### Android

The builds are in `builds/` on this Mac. That folder is not in git. They run on 64-bit ARM phones, which is nearly every phone since 2018.

1. On the phone, turn on Developer options and USB debugging, and connect it with a cable.
2. Check that it shows up: `adb devices`.
3. Install the release build:

   ```sh
   adb install -r builds/logos-wallet-release.apk
   ```

For the development build:

```sh
adb install -r builds/logos-wallet-development.apk
adb reverse tcp:8081 tcp:8081
npm start                          # then press a, or open the app
```

#### iPhone

Apple lets only your own certificate sign an app for your phone, and this Mac has none yet. The app compiles for a real iPhone; only the signing is left.

1. Open Xcode → Settings → Accounts and add your Apple ID. A free one works, but the app then stops opening after 7 days.
2. Run `open ios/LogosWallet.xcworkspace`. Select the LogosWallet project, then the LogosWallet target, then Signing & Capabilities. Tick "Automatically manage signing" and choose your team. If Xcode says the bundle id is taken, add something to the end of it here.
3. Connect the iPhone. On it, turn on Developer Mode (Settings → Privacy & Security) and restart.
4. Build and install the release build:

   ```sh
   npm run ios -- --device --configuration Release
   ```

5. If the phone says the developer isn't trusted, go to Settings → General → VPN & Device Management and trust your certificate.

For the development build, leave out `--configuration Release`, and keep the phone on the same Wi-Fi as the Mac.

The `npm run` scripts keep the Expo tools from loading the test keys in `.env.local`, so use them instead of calling `expo` yourself.

Don't run `npx expo prebuild --clean` in between: it resets the team you chose. If `ios/` is missing, run `npx expo prebuild` and then `pod install` in `ios/`.

### Check on both phones

- [ ] Create a key. The phone asks for your face, fingerprint or passcode.
- [ ] Let Face ID fail once. The passcode is offered, and it works.
- [ ] Add another fingerprint or face in the phone's settings, then send something. **The key must still work.**
- [ ] Save a backup to Files or Drive (on Android through the folder picker, for example to Documents or Drive), delete the app, install it again and restore. Time the wait after the passphrase: it should be under 3 seconds.
- [ ] Cards, tab bar, sheets and toasts look like glass in Dark and in Light.
- [ ] A sheet opens, follows your finger and closes. With the keyboard open, its field and button stay in view (Settings → Contacts → +).
- [ ] Scan an economy's code, a payment code and a deal code with the camera. The deal code is the dense one.
- [ ] Leave the app for 5 minutes. It asks for you again.
- [ ] Airplane mode: the banner shows, balances stay, and Send says why it can't.
- [ ] Turn on Reduce Transparency and Reduce Motion. Cards turn solid and springs become fades.
- [ ] Set the largest text size. Nothing is cut off.
- [ ] Switch Face ID off in Settings → Security. Signing then asks for the passcode.
- [ ] With an open trade, close the app for 20 minutes and see whether the phone gave it background time.

# Progress

The next session reads this file first, then carries on at "What's left".

## Status

| Step (frontend.md §14) | State |
| --- | --- |
| 1. Project setup | Done on the simulator and emulator. **The test on real phones is yours**: see the checklist below |
| 2. Shared | Done |
| 3. Keys | Done |
| 4. Onboarding | Done |
| 5. Economies and sync | Done |
| 6. Wallet | Done |
| 7. Governance | Done |
| 8. Ledger | Done |
| 9. Elder tools | Done. Never run against a live checkpoint, because neither test server has one |
| 10. Exchange | Done |
| 11. Charts and game layer | Done |
| 12. Settings and Operator | Done. The operator calls have never run against a server: they need a Magic login |
| 13. Adaptive layouts and large text | Done. The hinge layout has not been seen on a foldable |
| 14. Maestro journeys | 1 to 5 pass on Android. 6 needs you: see below |

## Decisions

### Evangeline's

- **`app/` and `assets/` live in `src/`** (16 December 2026). This overrides frontend.md §2.1.
- **Inside a feature, only `index.ts` sits at the root.** Everything else has a folder: `screens/`, `components/`, `queries/`, `schemas/`, `hooks/`, `lib/`, `test/` (16 December 2026).

### Packages

- `victory-native` is 42.0.1, not the latest: 43 and later need the renamed `react-native-skia`, and Expo 58 manages `@shopify/react-native-skia`.
- `@gorhom/bottom-sheet` works with Reanimated 4, so its fallback isn't needed.
- **Added `react-native-quick-crypto`** (and `react-native-quick-base64`, which it needs). frontend.md §5.2 asks for scrypt from `@noble/hashes` in under 3 s. In JavaScript on Hermes it took 29.8 s at N = 65536 in a debug build, and a lower N would weaken every backup. Only scrypt uses it, and a test proves it gives noble's result. AES-GCM is still noble's.
- `msw` is 2.x because 3.x has no CommonJS build for Jest. `tailwind-merge` is 2.x because 3.x is for Tailwind 4. `react-dom` is pinned to match React.
- The npm scripts set `EXPO_NO_DOTENV=1`, so the Expo CLI never loads the test keys.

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

Run on an Android 16 emulator against the live servers with `scripts/e2e.sh`, on the release build.

| Journey | Result | How it differs from frontend.md §14.1 |
| --- | --- | --- |
| 1. Join an economy | Pass | Opens the economy's link instead of scanning it |
| 2. Pay at a shop | Pass | 1.25 TEST, to stay under your limit. Link instead of scan |
| 3. Fund a road repair | Pass | One elder, because the live economy has one. Two elders voting is in `govern.test.tsx` |
| 4. Trade through a deal link | Pass | The app is the taker and a script is the maker |
| 5. Catch a rewritten history | Pass | The phone's memory is changed instead of the server, because a LOGOS server must be a public https host. Needs a build made with `scripts/debuggable.gradle` |
| 6. Move the economy | **Not run** | Needs an empty LOGOS server and its Magic login. The app's side is tested in `squash.test.ts` |

On iOS none has run yet: see item 1 under "For Evangeline".

## Bugs found by testing, and fixed

- **Release builds could not create a key.** Expo Router loads some routes before `_layout.tsx`, so the random source came too late. It now loads in `src/entry.ts`, before the router. frontend.md §1 says to import it first in `app/_layout.tsx`, which only works in development.
- **Android release builds crashed at launch.** R8 removed a constructor that WorkManager needs. `app.json` has a rule to keep it.
- **The app could say "Nothing left your wallet" when it had.** This happened if a server accepted a payment and went down before the app could check. Now only a clear refusal counts as not sent, and an uncertain trade is never forgotten.
- The app could turn Light by itself while the share sheet was open, and the iOS status bar was dark on dark in release builds.

## Not tested

- **Real phones.** Everything here ran on simulators and emulators.
- The camera. Codes were opened as links.
- Creating a key in the iOS *release* build. It launches, unlocks and shows the wallet, but nothing could tap it without Developer Mode. Creating one works in the iOS debug build and the Android release build.
- Operator tools, checkpoints, squashes, archives and delegate keys against a live server. Tests cover the elder side with a simulated one.
- A foldable or dual-screen device, and background claims (iOS simulators don't run them).
- How long scrypt takes on a mid-range phone.

## Tests

- `npm test`: the core's 26 vector tests, plus sync, squash recovery, migration, keys, backups, links, errors, portfolio, layouts, and screens for sending, voting, signing, trading and the Verify alert.
- `scripts/e2e.sh`: the Maestro journeys.
- `scripts/record-fixtures.mjs` records the servers' real answers again. It reads no key.

## For Evangeline

1. **Run `sudo DevToolsSecurity -enable`** if you want the Maestro journeys on iOS. Developer Mode is off on this Mac, and Xcode's UI testing won't start without it. Android doesn't need it.
2. Run the phone checklist below. Test a **release** build too (`--configuration Release` on iOS, `--variant release` on Android): two bugs showed only there.
   For journey 6, give me an empty LOGOS server with a Magic login, or run it yourself.
3. Check the bundle id `io.ainiro.logoswallet` before the first store build.
4. frontend.md §2.1 and CLAUDE.md still describe the old folder layout, and §1 the old place of the random-values import.
5. A pending mint stops trades with that economy for as long as the vote is open. `scripts/test-vote.ts` lists and clears test proposals.

## Phone checklist

### Install

iPhone, with a cable:

```sh
npx expo prebuild
npx expo run:ios --device          # pick your phone; choose your Apple team in Xcode if it asks
```

On the phone, turn on Developer Mode (Settings → Privacy & Security) and trust your certificate (Settings → General → VPN & Device Management).

Android, with USB debugging on:

```sh
npx expo run:android --device
```

Both need a passcode, and Face ID or a fingerprint set up. Use `npm start` afterwards to load the app again.

### Check on both phones

- [ ] Create a key. The phone asks for your face, fingerprint or passcode.
- [ ] Let Face ID fail once. The passcode is offered, and it works.
- [ ] Add another fingerprint or face in the phone's settings, then send something. **The key must still work.**
- [ ] Save a backup to Files or Drive, delete the app, install it again and restore. Time the wait after the passphrase: it should be under 3 seconds.
- [ ] Cards, tab bar, sheets and toasts look like glass in Dark and in Light.
- [ ] A sheet opens, follows your finger and closes.
- [ ] Scan an economy's code, a payment code and a deal code with the camera. The deal code is the dense one.
- [ ] Leave the app for 5 minutes. It asks for you again.
- [ ] Airplane mode: the banner shows, balances stay, and Send says why it can't.
- [ ] Turn on Reduce Transparency and Reduce Motion. Cards turn solid and springs become fades.
- [ ] Set the largest text size. Nothing is cut off.
- [ ] Switch Face ID off in Settings → Security. Signing then asks for the passcode.
- [ ] With an open trade, close the app for 20 minutes and see whether the phone gave it background time.

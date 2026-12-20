# Logos Wallet: frontend spec

The build spec for the Logos Wallet app, the client for the LOGOS protocol ([polterguy/logos](https://github.com/polterguy/logos)). **This file is the source of truth.** `design.md` has the visual rules and `mockup/` has the designed screens. Where a mockup and this file disagree, this file wins.

Contents:
1. Stack
2. Architecture
3. The protocol core
4. Talking to servers
5. Keys, secrets and backup
6. Data on the device
7. Sync and verification
8. Foreign exchange
9. Charts and the game layer
10. Screens and routes
11. UI system
12. Testing
13. Lint, format and commits
14. Build order
15. Environment

---

## 1. Stack

One Expo app, written in TypeScript (strict). It is not a monorepo.

| Concern | Choice |
| --- | --- |
| Framework | Expo SDK 58 or later (the latest at project start; `expo-hinge` needs 58), in a **development build**. The app has native modules, so it does not run in Expo Go. The New Architecture is on, which react-native-liquidglass requires |
| Routing | Expo Router, file-based routes in `src/app/` |
| Styling | NativeWind **4.2.x** with Tailwind CSS **3.4.x**, with the tokens from `design.md` only. design.md §1.3 and React Native Reusables are both written for this pair. Don't use NativeWind 5 or Tailwind 4: v5 is still a release candidate and uses a different setup |
| Components | React Native Reusables (shadcn for React Native), kept in `src/shared/ui` |
| Glass | `@minalranjit/react-native-liquidglass`, with `react-native-nitro-modules`. Pin the exact version and wrap it (§11.1) |
| Server data | TanStack Query |
| App-wide client state | Zustand |
| Forms | react-hook-form + zod, one schema per form |
| HTTP | axios, with one client per server (§4), parsing LOGOS responses with `lossless-json` (§4.3) |
| Sheets | `@gorhom/bottom-sheet` 5.x. It works with Reanimated 4, checked on iOS and Android. Never call `dismiss()` on a sheet that has not been opened: it can't open afterwards |
| Animation and gestures | Reanimated and Gesture Handler |
| Charts | `victory-native` 42.0.1 on `@shopify/react-native-skia`. Versions 43 and later need the renamed `react-native-skia`, which Expo 58 doesn't manage |
| Lists | FlashList for long lists (history, ledger) |
| Keys and secrets | `react-native-keychain` 11.x for keys and trade secrets (§5.1); `expo-local-authentication` for the app lock |
| Local database | `expo-sqlite` |
| Network status | `@react-native-community/netinfo` |
| Crypto | `@noble/curves` 1.9.x, `@noble/hashes` 1.8.x and `@noble/ciphers` 1.x, in pure JavaScript. Stay on these major versions: 2.x changes the import paths `src/core` uses. Add `react-native-get-random-values` and import it first in `src/entry.ts`, the app's entry file, before `expo-router/entry`. The core calls `crypto.getRandomValues`, and in a release build Expo Router can load a route before `_layout.tsx` runs |
| Backup key derivation | `react-native-quick-crypto`, with `react-native-quick-base64`, for scrypt only (§5.2). In JavaScript on Hermes, scrypt at N = 65536 took about 30 s in a debug build, and a lower N would weaken every backup |
| QR | `expo-camera` to scan; `react-native-qrcode-svg` to show |
| Foldables and dual screens | `expo-hinge` |
| Haptics | `expo-haptics` |
| Background claim watch | `expo-background-task` (best effort, §8.5) |
| Tests | Jest (`jest-expo`), React Native Testing Library, MSW, Maestro |

## 2. Architecture

### 2.1 Modular monolith of features

The app keeps Miso's frontend architecture, adapted to React Native. Code is split into independent **features**. A feature can be deleted, along with its route folder, and the app still builds and runs.

```text
logos-wallet/
  src/entry.ts                  the app's first module: random source, then the router
  src/assets/                   icons and splash image
  src/app/                      Expo Router: thin route files only
    +native-intent.tsx          turns logoswallet:// links into routes
    _layout.tsx                 providers, theme, app lock, startup sync, trade watcher
    (onboarding)/               welcome, create-key, backup, restore
    (tabs)/_layout.tsx          floating glass tab bubble (rail on wide screens)
    (tabs)/wallet/              index, send, review, sent, receive, history,
                                transfer/[op], profile, register
    (tabs)/exchange/            index (markets), trades, deal/new, deal/[d], pair/[pair], trade/[hashlock]
    (tabs)/govern/              index (proposals), proposal/[id], new, elders
    (tabs)/ledger/              index (live), verify, entry/[seq], checkpoints, archives
    (tabs)/settings/            index, keys, backup, contacts, security,
                                appearance, about
    economies/                  index, add, [id]
    elder/                      to-sign, delegate
    operator/                   sign-in, create, checkpoint, squash, backups, replica
  src/core/                     the LOGOS protocol (done, §3). No React or Expo imports
  src/features/<name>/
    screens/                    full screens, one per route
    components/                 parts of those screens
    queries/                    requests and TanStack Query hooks; keys start with the feature name
    schemas/                    zod schemas for its forms
    hooks/                      other hooks
    lib/                        its logic, without React
    test/                       its tests
    index.ts                    what route files may import; the only file at the feature's root
  src/shared/
    ui/                         React Native Reusables components, glass.tsx, toast, sheet
    forms/                      FormField and the composites (§2.3)
    api/                        axios client factory, error mapping, typed LOGOS endpoints
    db/                         SQLite schema and migrations (§6)
    keys/                       secure storage, signing, app lock (§5)
    lib/                        amounts, time, layout breakpoints, deal links
    stores/                     Zustand stores
    sync/                       sync and verification (§7), the one path for signed writes, rates
  src/test/                     Jest mocks, the simulated LOGOS server, integration tests
.maestro/                       end-to-end journeys (§14.1)
scripts/                        fixture recording and end-to-end helpers
```

A feature has only the folders it needs. `sync/` is in `shared` because wallet, governance, exchange and ledger all need it, and a feature can't import another.

Features: `onboarding`, `economies`, `wallet`, `governance`, `exchange`, `ledger`, `elder`, `operator`, `settings`.

**Rules**, enforced with ESLint `no-restricted-imports`:
- A feature never imports another feature. Route files are the only place where features are combined.
- Route files import only a feature's `index.ts`, never its inner files.
- `src/shared` never imports a feature.
- `src/core` imports nothing but `@noble/*`, and never React, React Native or Expo.
- Only `src/shared/ui/glass.tsx` imports the glass library.
- Only `src/shared/keys` reads private keys or secrets.

```js
// eslint.config.js (excerpt)
'no-restricted-imports': ['error', { patterns: [
  { group: ['@/features/*/*'], message: 'Import a feature only through its index.ts' },
  { group: ['@minalranjit/react-native-liquidglass'], message: 'Use <Glass> from @/shared/ui/glass' },
]}]
// plus overrides: files in src/features/<a>/** may not import @/features/<b>;
// src/shared/** may not import @/features/**; src/core/** may import only @noble/*
```

### 2.2 Where state lives

There are three places for state, as in Miso.

| State | Lives in | Never in |
| --- | --- | --- |
| Server data (economy, wallet, proposals, locks, ledger pages) | TanStack Query | Zustand |
| App-wide client state | Zustand: `session` (unlocked or not, operator login), `economy` (selected economy id), `toast` (the current toast), `preferences` (theme, haptics, hidden balances), `chrome` (what the focused screen tells the tab bar) | Query |
| Form state | react-hook-form, inside each form | anywhere else |
| Verified history, archives, contacts, trades | SQLite (§6) | memory caches beyond Query |
| Private keys, delegate keys, trade secrets | `react-native-keychain` only, read at the moment of signing | everywhere else |

### 2.3 Form components

These are the same `FormField` base and composites as in Miso, rebuilt on React Native Reusables, with the same anatomy:
- A label, with `*` when the field is required.
- A hint.
- The control.
- One bottom line: an error, a warning or helper text, in that order of priority.
- An amber border on a changed field.

Each component reads its state by `name` through `useFormContext()`. Every form is built from these.

| Component | Used for |
| --- | --- |
| `FormInput` | Names, URLs. The password type gets an eye toggle (backup passphrase) |
| `FormAmount` | Amounts typed in the currency's units, shown with its symbol and precision, stored as a smallest-units string with `parseAmount` |
| `FormKey` | A public key: paste, scan a QR code, or pick a contact. Shows the contact name and a short fingerprint. Valid only if `isPublicKey` |
| `FormTextarea` | Proposal reasons. The text stays on the device and only its SHA-256 goes in the payload |
| `FormSelect`, `FormSegmented` | Proposal type, vote, theme |
| `FormSwitch`, `FormCheckbox` | Auto-sign, biometric lock |
| `FormDateTime` | Proposal and lock expiries, with the limits (30 days, 24 hours) as validation |

Warnings are used for real advice and never block:
- "This server is not the economy's home"
- "Ten times your usual transfer"
- "The other economy has a pending mint"
- "Raises the supply by 4.2%"

## 3. The protocol core

`src/core` is already built and tested. It ships in this repo with its tests and the test vectors. **Use it for every payload, hash and signature; never rebuild them in a feature.**

| Module | Exports |
| --- | --- |
| `canonical.ts` | `canonical(fields)`, `sha256`, `sha256Bytes`, `canonicalSignatures` |
| `keys.ts` | `generateKeyPair`, `publicKeyOf`, `isPublicKey`, `PUBLIC_KEY_PATTERN`, `sign` (DER, base64), `verify` (accepts high-S), `exportPkcs8`, `importPkcs8`, `rawToDer` |
| `payloads.ts` (as `payloads`) | Builders that validate every field and return `{ fields, payload, id }`: `genesis`, `walletCreate`, `transfer`, `proposal`, `vote`, `lock`, `claim`, `refund`, `checkpoint`, `squash`, `delegate`, `revoke`. Also `isAmount`, `isServerUrl`, `MAX_SUPPLY`, `formats` |
| `ledger.ts` | `replay`, `applyEntry`, `entryHash`, `canonicalState`, `stateHash`, `ZERO_HASH`, `LedgerError`, `UnsupportedEntryError`, types `LedgerEntry`, `Lock`, `EconomyState` |
| `exchange.ts` | `createSecret`, `hashlockOf`, `checkCounterLock` (returns `{ ok, problems[] }` in plain words), `isPair`, `medianRate`, `MAX_LOCK_SECONDS`, `EXPIRY_GAP_SECONDS`, type `Deal` |
| `amounts.ts` | `formatAmount(units, precision)`, `parseAmount(text, precision)`. Amounts are strings or `bigint`, never `number` |

**Rules the protocol puts on the client.** Each one is enforced in code, not only in screen text.
1. **Build every payload from the app's own data** with the builders. Never sign a payload, or a field, that a server sent.
2. **Verify every response:** hash links, operation ids, signatures and state changes. On any mismatch, stop and show the Verify alert (§7). Never retry silently.
3. **Write only to the economy's home:** the server named by the latest migration, or the genesis `server`. Reads may use any server; writes to another server are refused in `src/shared/api`.
4. **Add an economy only by its id** (from a QR code, a link or a person), never by name or URL. Check that the server's genesis payload hashes to that id.
5. **Stop on unknown entry types:** `replay` throws `UnsupportedEntryError`. Show the economy as unsupported, and never skip the entry.
6. **Keep what was accepted:** the ledger head, ledger hash and state hash last verified for each economy (§6).
7. **Keep the archive before signing a squash** (§7.3).
8. **Trading rules** (§8): save the secret before any lock, run `checkCounterLock` before locking second or claiming first, and refuse while the other economy has a pending mint.

**Numbers.** Hermes supports `BigInt`. Amounts, nonces and supplies stay strings or `bigint` from the API to the screen. Only `formatAmount` turns them into display text.

## 4. Talking to servers

### 4.1 Clients

Each economy lives on its own server, so `src/shared/api` has a factory, `clientFor(baseUrl)`, which caches one axios instance per base URL:
- Base URL: the economy's API base, for example `https://evangeline-team.us.ainiro.io/magic/modules/logos/v1`.
- Timeout: 15 s, with one retry on a timeout for GETs only. **Never retry a POST automatically:** a transfer or lock retried blindly can confuse the nonce, and the user decides.
- Bodies are JSON objects of strings.
- `write(economy, path, body)` checks that `baseUrl` is the economy's home (§7.2) before posting, and throws `NotHomeError` otherwise.

### 4.2 Errors

The server answers errors with `{ "message": "…" }`. They are mapped once, in `src/shared/api/errors.ts`, to a typed error with words for people:

| Status | Meaning | Shown as |
| --- | --- | --- |
| 400 | Bad input, signature or secret | "The server refused this: <message>". This is a bug in the app if it ever happens, so log it |
| 403 | Not an elder (votes) | "Only elders can vote here" |
| 404 | Unknown wallet, proposal or lock | Context-specific, for example "That wallet isn't registered in Harbor Market" |
| 409 | Conflict: wrong nonce, duplicate, outdated proposal, lock already ended, claim after expiry, refund before it, a replica, or a server the economy moved from | The Not sent status screen, with the reason in plain words and "Nothing left your wallet" when true. A moved economy triggers a re-sync to the new home |
| 429 | Rate limit | "Too many requests to <server>. Try again in a minute" |
| network | No answer | The offline or unreachable banner (§11.5) |

### 4.3 LOGOS endpoints

All paths are under `/magic/modules/logos/v1/`. Arguments are query strings for GET and JSON strings for POST.

| Endpoint | Arguments | Returns (fields) | Used by |
| --- | --- | --- | --- |
| `GET economy` | none | `id, name, currency, symbol, precision, version, epoch, sequence, ledger_hash, supply, elders_version, elders` (count), `wallets` (count), `compacted_to` (-1 if never squashed), `genesis` (canonical payload) | Add economy, Economy, sync |
| `GET state` | none | the state of SPEC 4 plus `state_hash` | sync |
| `GET wallet` | `key` | `key, balance, nonce, elder` (bool), `reserved` (sum of its open locks). 404 if not registered | Home, Send, register check |
| `POST wallets` | `key, signature` | the new ledger entry | Register wallet |
| `POST transfers` | `sender, recipient, amount, nonce, signature` | the new ledger entry | Send |
| `POST locks` | `sender, recipient, amount, counter_economy, counter_server, counter_amount, hashlock, expires, nonce, signature` | the new ledger entry | Lock |
| `POST claims` | `lock, secret` | the new ledger entry | Claim (anybody) |
| `POST refunds` | `lock` | the new ledger entry | Refund (anybody) |
| `GET locks` | `id, hashlock, wallet, status (locked, claimed, refunded), offset, limit` (25, max 100) | `[{ id, sender, recipient, amount, hashlock, expires, counter_economy, counter_server, counter_amount, status, secret }]`, newest first. `secret` only once claimed | Check lock, Trades, Markets |
| `GET stats` | none | `supply, wallets, locks_outstanding, locked_amount, transfers_7d, transfers_30d, active_wallets_30d, claims_30d, refunds_30d` | Economy, before trading |
| `GET elders` | none | `[{ key, since }]` | Elders |
| `GET proposals` | `status (pending, executed, rejected, invalid), offset, limit` | `[{ id, type, payload, proposer, signature, elders_version, expires, status, created }]`, newest first | Proposals, the pending-mint check |
| `GET proposal` | `id` | the proposal's fields, `votes: [{ elder, vote, signature }]`, `required` | Proposal detail |
| `POST proposals` | the proposal's fields (SPEC 2.4) plus `signature` | the proposal | New proposal |
| `POST votes` | `proposal, elder, vote, signature` | the proposal's new status | Vote |
| `GET ledger` | `after` (default -1), `limit` (100, max 1000) | `[{ sequence, previous, operation, type, algorithm, payload, signatures, hash }]` | sync, Live ledger |
| `GET checkpoints` | `status (pending, ratified, superseded), offset, limit` | `[{ id, sequence, payload, previous, status, squash, created }]` | Checkpoints, To sign |
| `GET checkpoint` | `id` | its fields, `snapshot`, `signatures: [{ kind, elder, signature }]`, `delegations` | To sign, archive checks |
| `POST checkpoint-signatures` | `checkpoint, elder, signature`, and `delegate` when a delegate signed | the checkpoint's status | Sign checkpoint |
| `POST squash-signatures` | `checkpoint, elder, signature`, and `delegate` | the squash's status | Sign squash |
| `POST delegates` | `wallet, delegate` (left out to revoke), `nonce, signature` | the delegation | Delegate key |
| `GET delegate` | `wallet` | `delegate, nonce` | Delegate key |
| `GET archive` | `checkpoint` | `logos-archive/1` (SPEC 6.1). 409 once squashed | Before a squash, Archives |
| `GET migrations` | none | `[{ sequence, epoch, server, status (departed, arrived) }]` | the home check |
| `GET backup` | none | `logos-backup/1` (SPEC 7) | Operator, Backups |
| `POST genesis`, `checkpoints`, `squashes`, `verify`, `restore`, `archive-verify`, `replica`, `replica-sync`; `GET replica` | as in SPEC 5 to 8 | | Operator only, with a Magic login (§10.4) |

**Checked against the live test server on 14 December 2026** (economy, state, wallet, ledger, wallets, transfers, genesis). The rest come from the server code: confirm each against the server before building its screen, and record the real responses as MSW fixtures in `src/shared/api/fixtures/`.

**Numbers in responses.** Some read endpoints return JSON **numbers**, not strings:
- `GET economy`: `precision, epoch, sequence, supply, elders_version, elders, wallets, compacted_to`.
- `GET wallet`: `balance, nonce, reserved`.
- `GET ledger`: `sequence`.
- `GET locks`: `amount, expires, counter_amount`.

A supply or balance above 2^53 would lose precision in JavaScript. So `clientFor` parses LOGOS responses with `lossless-json` and turns every number into a string before anything else sees it. `GET state` already returns strings, and it is the source for amounts during sync.

**Write responses** (live):
- `POST genesis` → `{ economy, sequence, hash }`.
- `POST wallets` → `{ key, sequence, hash }`.
- `POST transfers` → `{ operation, sequence, hash }`.

- `POST locks` → `{ lock, sequence, hash }`.
- `POST claims` → `{ lock, status, paid, operation, sequence, hash }`.

The app checks that the returned `operation` (or `lock`) equals the id it computed, then reads the new entry with `GET ledger?after=` and verifies it like any other. A replayed transfer is refused with "Wrong nonce, expected N".

**This is not optional.** In the live trade on 15 December, `checkCounterLock` refused a correct lock read straight from the server: `10000` (a number) is not `'10000'` (a string). That failure is safe, but it would block every trade.

**Empty lists come back as an empty body**, not `[]` (seen on `GET proposals?status=pending`). `clientFor` turns an empty body on a list endpoint into `[]`.

Rate limits per caller: backup and archive 6 a minute, other reads 120 a minute, writes 60 a minute, new wallets and proposals 30 an hour each. Polling must stay well under these (§7.4).

### 4.4 Claim relay endpoints

Every LOGOS server runs a claim relay (polterguy/logos SPEC 9.2). It is part of the LOGOS API, so its base is the economy's home, the same `clientFor(home)` as §4.1; there is no separate relay URL or setting. After the taker locks, the app registers the trade with the relays of **both** homes, so either server can finish it.

| Endpoint | Arguments | Returns |
| --- | --- | --- |
| `POST watches` | `watch_server, watch_lock, claim_server, claim_lock` | `{ id, status, claim_lock, claim_expires }`. Registering the same pair again returns the existing row. 400 with the reason when: the lock to claim isn't open; the two locks don't share a hashlock; the locks don't name each other (each lock's `counter_server` must be the other server); both servers are the same; an address fails the server-URL rule. 404 when a lock can't be found on its server |
| `GET watches?claim_lock=` | `claim_lock` | `[{ id, claim_server, claim_lock, claim_expires, status (watching, claimed, expired, abandoned), attempts, last_error, created, updated }]` |

`watch_server` and `watch_lock` are where the secret will appear (the taker's own lock, which the maker claims); `claim_server` and `claim_lock` are the lock to claim with it (the maker's lock). The relay checks once a minute. Watches are the server's own records, not ledger state, and use the normal write and read limits (§4.3). A relay is a backup: if both are down, the trade still completes through the apps (§8.4).

### 4.5 Query keys

Every key starts with the feature name, then the economy id: `['wallet', economyId, 'balance', key]`, `['governance', economyId, 'proposals', status]`. Invalidate by prefix after a write, for example `['wallet', economyId]` after a transfer.

## 5. Keys, secrets and backup

### 5.1 Storage

Keys and secrets live in the iOS Keychain and the Android Keystore through `react-native-keychain`. Each item is its own `service`, read and written with `setGenericPassword` and `getGenericPassword`.

| Item | Service | Options |
| --- | --- | --- |
| Main private key (one for all economies) | `logos.key.main` | `accessControl` from the Face ID switch (below), `accessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY` |
| Delegate private key, per economy | `logos.key.delegate.<economyId>` | same |
| Trade secret, per hashlock | `logos.secret.<hashlock>` | same |
| Key derived from the backup passphrase | `logos.backup` | same. It lets the app add a new secret or delegate key to the backup without asking for the passphrase |
| Operator ticket (§10.4) | `logos.operator` | `accessible` only: it can't move money |

- The value stored is the PKCS#8 base64 (`exportPkcs8`) for keys, and the 64-hex secret for trades.
- Only `src/shared/keys` reads them. The exported API is `signWith(keyRef, payload)`, which reads the key, signs and drops it in one call, plus `getPublicKey()`. A key is never returned, logged or held in state.
- **The Face ID switch** (CreateKey, and Settings) sets `accessControl`:
  - on (the default): `BIOMETRY_ANY_OR_DEVICE_PASSCODE`. The phone asks for Face ID or a fingerprint, and accepts the passcode if that fails;
  - off: `DEVICE_PASSCODE`. The phone asks for the passcode only.
  The phone, not the app, enforces this every time the item is read. That prompt is the signing confirmation in the design's Review and sign sheet. Changing the switch reads each item once under the old rule and saves it again under the new one.
- **Don't use a "current biometrics only" rule** (`BIOMETRY_CURRENT_SET`, or `expo-secure-store`'s `requireAuthentication`). The phone deletes those items when someone adds a fingerprint or re-registers their face, and the wallet would be gone until restored from the backup.
- **A device passcode is required.** If the phone has none, the key can't be stored safely: onboarding stops with a message that asks the person to set one, and doesn't create the key.
- **iOS:** set `NSFaceIDUsageDescription` in `app.json` (`ios.infoPlist`), for example "Logos Wallet uses Face ID to confirm payments and votes." Without it, Face ID fails in a real build.
- **Android:** the library keeps the items encrypted with a key in the Android Keystore. Before release, check on a real Android phone that the prompt offers the PIN when the fingerprint fails, and that adding a fingerprint leaves the key readable.
- The app lock (`expo-local-authentication`) also runs when the app opens and after 5 minutes in the background.
- In Jest, mock `react-native-keychain` with an in-memory store (the library documents a Jest mock).

### 5.2 Backup file

One encrypted file holds everything needed to recover. It is created during onboarding and again whenever a key or an open-trade secret is added.

```json
{
  "format": "logos-wallet-backup/1",
  "kdf": { "name": "scrypt", "N": 65536, "r": 8, "p": 1, "salt": "<base64, 16 bytes>" },
  "cipher": { "name": "aes-256-gcm", "nonce": "<base64, 12 bytes>" },
  "data": "<base64 ciphertext + tag>"
}
```

The plaintext is JSON:

```json
{ "main": "<pkcs8>", "delegates": { "<economyId>": "<pkcs8>" },
  "secrets": [{ "hashlock": "…", "secret": "…", "economy": "…", "lock": "…" }],
  "contacts": [{ "key": "…", "name": "…" }],
  "economies": [{ "id": "…", "server": "…" }], "created": "<unix seconds>" }
```

- Use scrypt from `react-native-quick-crypto`, which is native, and AES-GCM from `@noble/ciphers`. A test checks that scrypt gives the same key as `@noble/hashes`.
- `economies` lets a restore add each economy again, verified from its first entry. A file without it still opens.
- The app keeps the current encrypted file. When a key or an open-trade secret is added, it updates that file and asks the person to save it again.
- Measure scrypt on a mid-range Android phone. Keep it under 3 s, lowering `N` to 32768 if needed and writing the value in the file. Run it after showing a progress state, so the UI never freezes without feedback.
- The passphrase is at least 10 characters, with a strength hint.
- Save the file through the share sheet on iOS (Files, iCloud Drive), and through the folder picker on Android, where the app reads the copy back before it counts as saved: Android's share sheet can't say whether anything was saved. The file name is `logos-backup-<yyyy-mm-dd>.lgb`, as in the RestoreBackup mockup, and the restore file picker offers `.lgb` files.
- **Restore** accepts this file, or a bare PKCS#8 key pasted or imported (keys made with OpenSSL).
- Until a backup exists, Home shows a banner and Receive explains why first.

## 6. Data on the device

`expo-sqlite`, with numbered migrations in `src/shared/db/migrations/`.

| Table | Columns | Notes |
| --- | --- | --- |
| `economies` | `id` (pk), `name, currency, symbol, precision, genesis, home, added_at, head_seq, head_hash, state_hash, verified_at, status` (ok, unsupported, alert), `snapshot, trusted_from, alert` | What the app last **accepted**. Written only by sync after a full check. `snapshot` is the accepted state, trusted only if it hashes to `state_hash`, so a launch doesn't check every signature again. `trusted_from` is `genesis` or `checkpoint:<entry>`. `alert` holds the evidence for the Verify alert |
| `entries` | `economy, sequence` (pk together), `previous, operation, type, payload, signatures, hash, seen_at` | Verified ledger entries, kept for history, charts and evidence. LOGOS entries carry no time, except claims and refunds. `seen_at` is that time, or when this phone first saw the entry, or 0 for entries from the first download |
| `archives` | `economy, checkpoint` (pk), `from_seq, to_seq, file_uri, verified_at` | Archives downloaded before a squash (§7.3) |
| `contacts` | `key` (pk), `name, created` | Never sent anywhere |
| `trades` | `hashlock` (pk), `deal` (canonical JSON), `role` (maker, taker), `my_lock, their_lock, my_economy, their_economy, status, relay_watches (JSON list of `{ server, id }`), created, updated` | No secret here; it is in secure storage |
| `progress` | `badge` (pk), `earned_at`; plus `xp` | The game layer (§9.3) |
| `settings` | `key` (pk), `value` | Theme, haptics |

## 7. Sync and verification

### 7.1 Adding an economy

1. The person scans a QR code or opens a link carrying `economy id + server URL`, or types both.
2. `GET economy` on that server. Check that `sha256(genesis) === id`, and parse the genesis with `canonical` round-trip.
3. Work out the home (§7.2). If the server isn't the home, show a warning and switch reads to the home.
4. Show the Add economy confirmation (name, symbol, supply, elders, home), then run the first sync (§7.3) on the Verifying screen.
5. Offer **Register wallet** (`wallet.create` with the main key) if `GET wallet` returns 404.

### 7.2 The home

The home is the `server` of the last migration in `GET migrations` (whether `departed` on the old server or `arrived` on the new one). With no migrations, it is the genesis `server`. It is recomputed on every sync. Every executed `server.migrate` entry replayed changes it. When the home changes:
- update `economies.home`;
- show a toast "Harbor Market moved to <host>";
- send writes only there.

### 7.3 Full sync

Sync runs off the render path, in batches of up to 500 entries, yielding between batches so the UI stays responsive.

1. Load the accepted `head_seq`, `head_hash` and state (from the stored `snapshot`, checked against `state_hash`).
2. Page `GET ledger?after=head_seq&limit=1000` until empty. For each entry, `applyEntry` checks the hash link, operation id, entry hash, signatures, votes and state rules.
3. Compare the resulting `stateHash` with `GET state`'s `state_hash`, and the last entry's hash with `GET economy`'s `ledger_hash`.
4. If everything matches, store the entries and the new head and hashes in one transaction, and show "Everything checks out".
5. **Any mismatch, or an entry before our head that differs from the one we stored:** stop, store nothing new, set `status = alert`, and open **Verify alert** with what differs (expected vs shown) and evidence kept. Never retry silently.
6. `UnsupportedEntryError`: set `status = unsupported`, with an "Update the app" message.

**After a squash** (`compacted_to` above our head): the server no longer has the entries we need. Fetch the ratified checkpoint at `compacted_to`, verify its signers against the **elders we already trust** (not the snapshot's list), check the snapshot against its `state_hash`, then continue from it. Label it "Trusted the elders' checkpoint at entry N" rather than "replayed from genesis", as SPEC 5 requires.

**Before an elder signs a squash:** download `GET archive?checkpoint=`, verify it on the device (replay to the target, compare the target's fields, count the signatures), store the file and its row in `archives`, and only then enable Sign squash.

### 7.4 Polling and "live"

The server has no push, so live means polling.

| Screen | What | Interval |
| --- | --- | --- |
| Live ledger, open | `GET ledger?after=head` | every 4 s |
| Trade with an open lock, open | `GET locks?id=` on both servers | every 5 s |
| Home, open | `GET wallet` for the selected economy, then a sync if the nonce or balance changed. The balances shown always come from the replayed ledger | every 15 s |
| Anything else | on focus, and pull to refresh | — |
| Background | stopped, except the trade watcher (§8.5) | — |

Polling stops when the app is in the background or offline (NetInfo), and backs off to 60 s after three failures.

## 8. Foreign exchange

### 8.1 The deal link

A client-only format, not part of the protocol. It holds no secret. It is canonical JSON of strings, base64url encoded, in `logoswallet://deal/<data>`, and shown as a QR code.

| Field | Meaning |
| --- | --- |
| `v` | `1` |
| `give_economy`, `give_home`, `give_amount` | What the maker (Alice) locks: economy id, its home, smallest units |
| `get_economy`, `get_home`, `get_amount` | What she wants in return |
| `maker` | Alice's public key (her wallet in `get_economy`) |
| `taker` | Bob's public key (his wallet in `give_economy`) |
| `maker_expires` | Her lock's expiry (unix seconds), at most 24 h ahead |
| `taker_expires_max` | The latest expiry for Bob's lock: `maker_expires − 3600` |
| `hashlock` | sha256 of her secret |
| `maker_lock` | Her lock id, once locked |

`src/shared/lib/deal.ts` encodes it, decodes it and validates every field with the core's `formats`.

### 8.2 Maker steps (Alice)

1. New deal: amounts, the other person (contact or scanned key), economies. `createSecret()`, then **save the secret** to `secret.<hashlock>` and update the backup **before** anything else.
2. Sign and post the lock (`payloads.lock` with the `get_*` fields as the counter fields). Store the trade row and show the deal link and QR.
3. Poll `GET locks?hashlock=` on `get_home`. When Bob's lock appears, run `checkCounterLock` against the deal: amount, recipient (Alice), hashlock, expiry ≤ `taker_expires_max` and still claimable, status `locked`, counter fields naming `give_economy`/`give_home`/`give_amount`. Also run `GET proposals?status=pending` on `get_home`: no pending `mint`.
4. If all pass: `POST claims` on `get_home` with the secret.
5. **At once, claim her own lock for Bob:** `POST claims` on `give_home` with the same secret. A claim needs no key and can only pay Bob.

### 8.3 Taker steps (Bob)

1. Open the deal link or QR. Fetch Alice's lock from `give_home` (after confirming it is the home of `give_economy`), then run `checkCounterLock` and the pending-mint check on `give_economy`. Show **Check their lock** with each check passed or failed in plain words. Any failure means no Lock button.
2. Lock on `get_home`: recipient Alice, the same hashlock, expiry ≤ `taker_expires_max`, counter fields naming `give_*`.
3. Register the trade with the claim relays of both homes (§4.4): watch his own lock (claimed by Alice), claim Alice's lock.
4. Watch (§8.5). Once his lock shows `claimed`, read the `secret` and claim Alice's lock if it is still open.

### 8.4 Endings

| Situation | The app does |
| --- | --- |
| Bob never locks | Refunds Alice after `maker_expires` (button, and automatically on next open) |
| Alice never claims | Refunds Bob after his expiry, then Alice after hers |
| One side claimed, the other expired | Trade status "Settled on one side only" (TradeOneSide screen). Keep the secret, both lock ids and both ledger entries as evidence, shareable |
| Both claimed | "Complete", with the rate. Delete the secret from secure storage after 7 days |

### 8.5 Watching in the background

Phones don't promise background time, so the trade must not depend on it:
- the maker's app claims both sides in one go (§8.2 step 5);
- the claim relays on both homes are the backup;
- `expo-background-task` also checks open trades when the OS allows it.

### 8.6 Rates and markets

For each pair of economies the person knows:
- read claimed locks on both homes and pair them with `isPair`;
- rate = `medianRate` of the pairs;
- also count trades and distinct wallets.

Every rate on screen shows "from N trades · M wallets".

## 9. Charts and the game layer

### 9.1 Rules

- **Every chart is built from verified data in SQLite**, never from unverified server responses.
- Gains and losses show an arrow and a + or − sign as well as colour.
- Values are shown in a LOGOS currency the person picks (Settings), converted with median rates. Never fiat.
- Entries without a time count as the starting balance, never as a gain in the chart's range.
- After a squash, a chart starts at the oldest entry held (or earlier with archives).

### 9.2 Charts

| Screen | Chart | Data |
| --- | --- | --- |
| Home | Portfolio value: line over 1D, 1W, 1M, 1Y, All; change since start; sparkline per holding | Own balances over time from `entries`, times median rates |
| Markets | Per pair: last rate, 7-day change, volume, sparkline | Paired locks |
| Pair (Rates) | Daily candles (low, median, high) with volume bars, ranges 1W, 1M, 3M, All | Paired locks by day |
| Economy | Supply with mints marked; transfers per day; active wallets | `entries`, `GET stats` |
| Proposal | Supply before and after a mint; dilution of each holder | proposal + state |
| Live ledger | Streaming rows with a verify tick | polling |

All charts use victory-native on Skia, with the glassy style in design.md: a line with a soft halo, translucent bars and candles with a stroke.

### 9.3 Game layer

Levels and badges reward taking part, never trading volume or frequency. Everything is computed locally from verified data and stored in `progress`.

| Badge (as in the Profile mockup) | Earned when | XP |
| --- | --- | --- |
| Backed up | First backup saved | 50 |
| First trade | First trade completed (both sides claimed) | 40 |
| Voter | First vote | 30 |
| 7-day verifier | Verified a ledger 7 days in a row | 50 |
| 30-day verifier | Verified a ledger 30 days in a row | 100 |
| Elder | Became an elder in any economy | 100 |
| Delegate | Set up a delegate key | 30 |
| Founder | Founded an economy (signed a genesis) | 100 |
| Bridge builder | Completed trades in three different pairs of economies | 60 |

Joining an economy also gives 20 XP, and signing a checkpoint 30.

Levels come every 150 XP: 1 Newcomer, 2 Member, 3 Citizen, 4 Steward, 5 Guardian, 6 Keeper.

Profile shows:
- the level and the XP to the next one;
- counts for Trades, Votes, Day streak and Economies;
- one suggested next step ("vote on 3 more proposals");
- the badges, earned and not yet earned.

The mockups show Level 4 on Home and Level 5 on Profile. That is sample data: both read the same `progress`.

## 10. Screens and routes

### 10.1 Screens with a mockup

Mockup files are in `docs/mockup/`, with a picture of each in `docs/mockup/screens/`.

| Route | Feature | Mockup | Notes |
| --- | --- | --- | --- |
| `(onboarding)/welcome` | onboarding | Welcome | |
| `(onboarding)/create-key` | onboarding | CreateKey | Biometric lock switch on this screen |
| `(onboarding)/backup` | onboarding | BackupKey | §5.2 |
| `(onboarding)/restore` | onboarding | RestoreBackup | "Import a PKCS#8 key" opens a sheet |
| `(tabs)/wallet` | wallet | Main | Home: portfolio chart, holdings (one row per economy your key is registered in, with its balance and its value in the home currency), recent. Offline: OfflineHome. Loading: HomeLoading |
| `(tabs)/wallet/profile` | wallet | Profile | Level and badges |
| `(tabs)/wallet/send` | wallet | Send | Review opens the sign sheet; status screens follow |
| `(tabs)/wallet/review` | wallet | ReviewSign | Full-screen variant used from a scanned payment request |
| `(tabs)/wallet/sent` | wallet | SendSuccess, SendFailed | Status screens |
| `(tabs)/wallet/receive` | wallet | Receive | QR of `logoswallet://pay?key=&economy=&amount=` |
| `(tabs)/wallet/history` | wallet | History | Filters: All, Sent, Received, Trades, Mints |
| `(tabs)/wallet/transfer/[op]` | wallet | TransferDetail | |
| `economies` | economies | Economies | |
| `economies/add` | economies | AddEconomy | §7.1 |
| `economies/[id]` | economies | EconomyDetail | |
| (sheet) | economies | EconomySheet | Economy switcher, used on Wallet, Govern and Ledger |
| `(tabs)/govern` | governance | Proposals | Pending, Executed, Rejected |
| `(tabs)/govern/proposal/[id]` | governance | ProposalDetail | |
| `(tabs)/govern/new` | governance | NewProposal | Fields change with the type |
| `(tabs)/govern/elders` | governance | Elders | |
| `elder/to-sign` | elder | ToSign | §7.3 for squashes |
| `elder/delegate` | elder | DelegateKey | |
| `(tabs)/exchange` | exchange | Markets | Your pairs, All, Movers |
| `(tabs)/exchange/pair/[pair]` (`<id>-<id>`) | exchange | Rates | Candles |
| `(tabs)/exchange/trades` | exchange | Trades | |
| `(tabs)/exchange/deal/new` | exchange | NewDeal | |
| `(tabs)/exchange/deal/[d]` | exchange | CheckLock | Opened by a deal link |
| `(tabs)/exchange/trade/[hashlock]` | exchange | TradeDetail, TradeOneSide | |
| `(tabs)/ledger` | ledger | LiveLedger | |
| `(tabs)/ledger/verify` | ledger | Verify, SyncProgress, VerifyAlert | |
| `(tabs)/ledger/checkpoints` | ledger | Checkpoints | |
| `(tabs)/settings` | settings | Settings | |
| `(tabs)/settings/appearance` | settings | Appearance | Dark (default), Light, System |
| `(tabs)/settings/contacts` | settings | Contacts | Search, add with a sheet |
| `operator` | operator | Operator | Hidden until an operator signs in |
| `operator/backups` | operator | Backups | |
| (launch) | — | Splash | While the app lock runs |
| (global) | shared/ui | Toasts | The toast kinds |

### 10.2 Screens without a mockup

Build these from the same components and patterns as the nearest designed screen.

| Route | Pattern to follow |
| --- | --- |
| `(tabs)/wallet/register` (Register wallet) | A ReviewSign-style confirmation plus the sign sheet |
| `(tabs)/ledger/entry/[seq]` (Entry detail) | TransferDetail |
| `(tabs)/ledger/archives` (Archives) | Checkpoints |
| `(tabs)/settings/keys` (Keys and backup) | Settings list rows, plus BackupKey for a new backup |
| `(tabs)/settings/security` | Settings rows with switches |
| `(tabs)/settings/about` | Settings rows |
| `operator/sign-in` | A form: Magic username and password, stored in secure storage |
| `operator/create` (genesis) | NewProposal-style form, then the sign sheet |
| `operator/checkpoint`, `operator/squash`, `operator/replica` | Operator rows that confirm with a sheet and end in a toast |

### 10.3 Navigation

- Tabs: **Wallet, Exchange, Govern, Ledger, Settings**, in the floating glass bubble (§11.2).
- The economy switcher (a sheet) sits at the top of Wallet, Govern and Ledger. Exchange spans two economies, so it has no switcher.
- Elder tools appear in Govern for elders only (To sign badge count). Operator appears in Settings only after an operator signs in; the sign-in link is on the About page.
- The bell on Home lists what is waiting: votes, trades to claim, ledger warnings, a missing or outdated backup. LOGOS has no push, so nothing arrives while the app is closed.

### 10.4 Operator login

Operator endpoints need a Magic login, not a signature. Sign in with `GET /magic/system/auth/authenticate?username=&password=` on the economy's server and use the returned `ticket` (a JWT) as a Bearer token on operator calls only. The token lives in secure storage, and is never used for anything that moves money (nothing can).

## 11. UI system

### 11.1 Glass

`src/shared/ui/glass.tsx` is the only file that imports `@minalranjit/react-native-liquidglass`. It exports `<Glass>`, `<GlassBackdrop>` and `<GlassProvider>` with our own props (`variant: 'card' | 'bar' | 'sheet' | 'control'`, `radius`, `tint`), mapped to the library's.

| Platform | Result |
| --- | --- |
| iOS 26+ | Apple's Liquid Glass |
| Older iOS | System blur with a light edge |
| Android 13+ | Real lens (AGSL), light blur, rim |
| Android 12 | GPU blur |
| Older Android | Frosted fill |
| Reduce Transparency | Solid `card` colour |

Rules:
- Each screen's content goes inside `<GlassBackdrop>`. Floating glass (the tab bubble, the top edge, sheets, toasts, floating buttons) sits **beside** it, not inside: on Android, glass can't bend a view it's part of.
- Cards inside scroll content use `<Glass variant="card">` too. On Android they render the frosted fill, which is expected.
- The strip under a scrolled header fades to `bg` instead of blurring: nothing in the stack can blur with a mask.
- Never animate the glass's own opacity. Fade its content.
- If the library ever has to go, reimplement `glass.tsx` with `expo-glass-effect` (iOS 26) and `expo-blur` (`BlurTargetView`, `dimezisBlurView`), and nothing else changes.

### 11.2 Tab bar

The tab bar is a floating capsule, 358 × 64 on phones, 16 pt from the sides and 26 pt above the bottom safe area. Inside it, five items, 52 pt tall, sit on a sliding accent-soft pill that springs to the active tab (`.42s`, overshoot). The active icon lifts and its stroke thickens. It is our own (`src/shared/ui/tab-bar.tsx`), on `<Glass variant="bar">`: the library's `GlassNavigationTabBar` can't do the sliding pill and the lifted icons. On medium and expanded widths, this becomes a rail on the left (§11.6).

### 11.3 Feedback

| Kind | Component | Rules |
| --- | --- | --- |
| Toast | `useToast().show(text, tone)`; tones `ok, info, warn, err` with check, info, alert and x icons | One at a time, 62 pt below the top, glass pill, 2.6 s, `accessibilityLiveRegion="polite"`. Used for results that need nothing more |
| Bottom sheet | `@gorhom/bottom-sheet` with a glass background | Review and sign, Switch economy, Filters, New contact, Notifications, Import a key |
| Status screen | `StatusScreen` | The end of a money action: Sent, Not sent (reason + "nothing left your wallet", only when the server clearly refused), Not sure yet (no answer). Claims and refunds show their result on the trade's own screen |
| Inline warning | the form field's bottom line | Advice that doesn't block |

**Rule: every action confirms itself, on the screen where it happened.** An action is anything that signs, sends, saves, deletes or changes a setting. When it succeeds:
1. show a toast saying what happened, in the past tense ("Backup saved", not "Saving…" or "OK");
2. change the screen so the result stays visible after the toast fades: the button that did it becomes the next step (for example "Continue to my wallet"), a chip or status line shows the new state, or the item moves to its new place;
3. never navigate away as the only feedback. If the next screen is elsewhere, show 1 and 2 first and let the person tap on.

While it runs, the button shows a spinner and is disabled, so it can't be tapped twice. When it fails, use an `err` toast with the reason from §4.2 and leave the screen as it was. Money actions still end on a status screen (Sent, Not sent, Not sure yet), as above. Tabs, filters, chips, sheets opening and closing, and switches that only change how the app looks give their feedback by changing visibly, and need no toast.

The mockup shows the result of each action when you tap it; `docs/mockup/screens/after/` has a picture of each one just after the tap.

| Screen | Action | Toast (tone) | What stays on screen |
| --- | --- | --- | --- |
| BackupKey | Save encrypted backup | Backup saved · keep the passphrase somewhere safe (ok) | Button becomes "Continue to my wallet"; "Later" goes |
| RestoreBackup | Restore my wallet | Wallet restored · 3 economies and 1 open trade (ok) | Passphrase error cleared; button becomes "Open my wallet" |
| RestoreBackup | Import key (sheet) | Key imported · fingerprint … (ok) | Sheet closes |
| CreateKey | Unlock with Face ID switch | On: "Face ID on · every signature asks for it" (info). Off: "Face ID off · signing will ask for your passcode" (warn) | Switch position |
| AddEconomy, EconomyDetail | Register my wallet here | Registered in <economy> (ok) | Button becomes "Open <economy>" or "Back to wallet" |
| ProposalDetail | Vote yes, Vote no | Vote signed (ok for yes, info for no), with the XP when some was earned (§9.3) | Your row says how you voted; tally and status follow the vote (yes can execute it, no leaves it pending); buttons become "Back to proposals" |
| Proposals, EconomySheet | Vote yes, Vote no on a card | as ProposalDetail | Card shows "You voted yes/no" and the new tally; buttons become "Details" |
| NewProposal | Sign and propose | Proposal signed and sent to the elders (ok) | Button becomes "Back to proposals" |
| ToSign | Sign checkpoint, Sign squash | Checkpoint signed … / Squash signed · 1 of 2 (ok) | Row shows signed and the new count |
| DelegateKey | Sign checkpoints automatically switch | On: info, says what the app signs by itself. The phone still asks for Face ID, because the delegate key has the same rule as the main key (§5.1). Off: warn, "You will approve each checkpoint yourself" | Switch position |
| NewDeal | Create deal and lock | <amount> locked · send <name> the deal link (ok) | Button becomes "View the trade" |
| CheckLock | Decline deal | Deal declined · nothing was locked (info) | Button becomes "Back to trades" |
| TradeDetail | Claim | Claimed 500.00 OAK · both sides done (ok) | Trade shows complete |
| Rates | Watch | Watching / Stopped watching <pair> (ok / info) | Watch button highlighted or not |
| Send, ReviewSign | Confirm with Face ID | (none) | SendSuccess or SendFailed status screen |
| Receive, TransferDetail | Copy | Public key copied / Copied (ok); Payment link copied (info) | Nothing else |
| TransferDetail | Save <name> as a contact | <name> saved to contacts (ok) | Button becomes "Open contacts" |
| Contacts | Save contact | <name> saved (ok); "Add a name" or "That isn't a LOGOS public key" (err) | Sheet closes; contact in the list |
| VerifyAlert | Share evidence with the elders | Evidence shared · send it to the elders (ok). The app opens the share sheet and can't know who gets it | Button becomes "Open the live ledger" |
| Operator | Sign out of Magic | Signed out of Magic (info) | Button becomes "Back to settings" |
| Operator, Backups | Create, propose, request, restore | As the sheet says (ok) | §10.2: each ends in a toast |

### 11.4 Loading

- Skeleton blocks in the shape of the screen, pulsing gently (`breathe`, 1.4 s). Never a blank page with a spinner.
- The first sync and a re-check use SyncProgress: download, signatures, replay, compare with the home.
- Splash shows while the app lock runs.

### 11.5 Offline and unreachable

- NetInfo offline: a banner under the header, "Offline · last verified 10 min ago". Balances, history and Receive work. Send, Trade, Vote, Claim and Register are disabled, and tapping them shows an error toast explaining why.
- One server unreachable: the same banner for that economy only, with Retry. Others carry on.

### 11.6 Every screen size

`src/shared/lib/layout.ts` exposes `useLayout()`, built on `useWindowDimensions` and `expo-hinge`:

| Width (dp) | Class | Layout |
| --- | --- | --- |
| < 600 | compact | One pane, tab bubble |
| 600 – 839 | medium | Rail + list and detail (Proposals + a proposal; Trades + a trade) |
| ≥ 840 | expanded | Rail + two panes, or three from 1200 (Markets, the pair's chart, Live ledger) |
| spanned across a hinge | dual | One pane per screen; nothing under the hinge. `expo-hinge` gives its angle and status but not its position, so a half-open device in a wide window splits in the middle |

- The route files pick one, two or three panes with `<Panes>`: `wallet/index`, `govern/index`, `exchange/index` and `exchange/trades`.
- Content has a readable maximum width (560 dp for forms and detail, 720 dp for lists).
- Mockups: TabletTerminal, FoldOpen, DuoSpanned.

### 11.7 Large text

The app follows the system text size. The mockups at 130% and 160% are LargeHome, LargeSend, LargeMarkets and LargeProposal.
- No fixed heights on anything holding text. Use `minHeight`, and let it grow.
- Text wraps. Only keys and hashes are shortened, in the middle (`MFkwEw…Rk3Q`), with the full value a tap away.
- Rows that don't fit stack: the Send, Receive and Trade buttons wrap (`flexWrap`, `flexBasis: 96`), and a label moves above its value.
- Tab bar labels are capped (`maxFontSizeMultiplier={1}`). Long-press shows the label large.
- Test at 100%, 130% and 200%.

### 11.8 Motion and performance

- Animate only `transform` and `opacity`, on the UI thread (Reanimated). Never layout.
- Press: scale to .96, spring back. Light haptic on primary actions only.
- Balances roll to new values. Trade steps fill in as they finish. Signing success shows a tick and a success haptic; failure shakes the sheet once.
- Reduce Motion turns springs into fades.
- Ledger replay and signature checks run in batches off the render path (§7.3).

### 11.9 Accessibility

- Every icon button has an `accessibilityLabel` (the mockups' `aria-label`s are the words to use).
- Touch targets are at least 44 × 44 pt.
- Contrast is at least 4.5:1 for text in both themes. The tokens in design.md already meet it.
- Status and live regions are announced. Charts have a text summary ("Up 4.2% this week").

## 12. Testing

| Kind | Tools | What | Runs |
| --- | --- | --- | --- |
| Static | TypeScript strict, ESLint, Prettier | Types, feature boundaries, import rules | on save and every push |
| Protocol | Jest, `src/core/test` | Both test-vector files byte for byte, invalid cases, replay, tampering | every push |
| Unit | Jest (`jest-expo`) | zod schemas, `parseAmount`, deal links, error mapping, home calculation, backup encrypt/decrypt round trip | every push |
| Integration | Jest + React Native Testing Library + MSW | Screens with real providers: send, vote, the lock check refusing a bad lock, the verify alert on a tampered ledger | every push |
| End-to-end | Maestro | The journeys in §14.1, on simulators, against the test servers, with `scripts/e2e.sh` | before every release |

Large-text and size checks: render the key screens at text scale 1, 1.3 and 2, and at 390, 820 and 1366 widths.

The core's tests were written for Vitest and converted to Jest globals; all 26 pass under Jest (checked with ts-jest). Run them with `npm test -- src/core`. The tests import JSON, so `tsconfig.json` needs `resolveJsonModule: true`.

MSW stays on 2.x: 3.x has no CommonJS build for Jest. Run the app as a **release** build before every release too. Two bugs showed only there.

## 13. Lint, format and commits

- ESLint (Expo config, plus the import rules in §2.1), Prettier, TypeScript strict. Run `npm run lint` after every change and fix all errors.
- No inline colours or raw Tailwind colours. Use the tokens in design.md as NativeWind classes. New looks become variants in `src/shared/ui`.
- Conventional Commits: `feat(wallet): send with review sheet`, `fix(core): …`, `test(exchange): …`.
- Never commit secrets, keys, keystores or `.env.local`.

## 14. Build order

1. **Project setup:** Expo app, dev build on iOS and Android, NativeWind and the theme tokens, React Native Reusables, ESLint rules, Jest. Move `src/core` in and make its tests pass under Jest. Before going further, make one **test build** on a real iPhone and a real Android phone with: a styled screen in dark and light, a glass card, a bottom sheet opening and closing, and a key saved and read back through `react-native-keychain` with Face ID or a fingerprint. Any library that fails here is replaced now, not later (the fallbacks are in §1).
2. **Shared:** `glass.tsx`, toast host, sheet, StatusScreen, skeleton, offline banner, form components, `clientFor` and error mapping, SQLite and migrations, `useLayout`.
3. **Keys:** secure storage, `signWith`, app lock, backup file (encrypt/decrypt with tests).
4. **Onboarding:** Welcome, Create key, Backup, Restore.
5. **Economies and sync:** Add economy, home calculation, full sync, Verifying, Verify alert, switcher sheet.
6. **Wallet:** Register, Home, Send with sign sheet and status screens, Receive, History, Transfer detail.
7. **Governance:** Proposals, Proposal detail and voting, New proposal, Elders.
8. **Ledger:** Live ledger, Verify, Checkpoints, Entry detail, Archives.
9. **Elder tools:** To sign (with the archive step), Delegate key.
10. **Exchange:** deal links, New deal, Check lock, Lock, Claim (both sides), Refund, Trades, claim relay registration, background watch, Markets and Pair charts.
11. **Charts and game layer:** portfolio values, badges, Profile.
12. **Settings and Operator.**
13. **Adaptive layouts** (rail, panes, hinge) and the **large-text pass.**
14. **Maestro journeys.**

### 14.1 Journeys (Maestro)

The flows are in `.maestro/`. They open links instead of scanning codes and stay under 10.00 a payment. The live economy has one elder, so journey 3 needs one vote. PROGRESS.md has the latest results.

1. Join an economy: create key, back up, scan the economy QR, register.
2. Pay at a shop: scan a receive QR, 12.50 TEST, Face ID, see it in History.
3. Fund a road repair: propose a mint with a reason; two of three elders vote yes; supply updates.
4. Trade ALPHA for BETA through a deal link; both sides complete.
5. Catch a rewritten history: a tampered server makes the app stop with the Verify alert.
6. Move the economy: restore on a new server, approve the migration, apps follow the new home.

## 15. Environment

| Item | Value |
| --- | --- |
| Test server | `https://evangeline-team.us.ainiro.io/magic/modules/logos/v1`, upgraded and live since 14 December 2026 |
| Test economy | "Evangeline Test Economy", Test Coin, `TEST`, precision 2, 1,000,000.00 supply. Id `700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953`. It has a founder (the only elder) and a second test wallet that received 12.50 TEST. `src/core` replays its ledger to the server's exact state hash and rejects a tampered copy |
| Test keys | The founder and second wallet's test keys are kept outside the repo. Ask Evangeline; put them in `.env.local` for local scripts and Maestro only |
| Second server | `https://app.ainiro.io/magic/modules/logos/v1`, with "Evangeline Test Economy B" (Test Coin B, `TESTB`, precision 2, 1,000,000.00), id `8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8` |
| Live trade (15 December 2026) | 100.00 TEST for 50.00 TESTB between the two founders. Both locks checked with `checkCounterLock`; Alice claimed Bob's lock, and the claim helper (then a separate module) claimed hers for Bob. Both ledgers replay to the servers' exact state hashes, and `isPair` recognises the trade. Use it as the reference for the trade screens and MSW fixtures |
| Claim relay | Built into LOGOS since `polterguy/logos` commit `6e02328`, at `<home>/watches` on both test servers (§4.4). Live test, 16 December 2026: 3.00 TESTB for 6.00 TEST, registered only with app.ainiro.io's relay, which read the secret from evangeline-team and claimed by itself on its first run. Both ledgers replay to the servers' state hashes. The old `polterguy/logos-relay` module is retired |
| `.env.local` (never committed) | Test founder keys for local scripts only |
| Protocol reference | `SPEC.md` and `AGENTS.md` in polterguy/logos; test vectors in `src/core/test/` |

Build against the two live test economies, and record their responses as MSW fixtures for the automated tests.

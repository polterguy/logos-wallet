# Logos Wallet

The iOS and Android app for [LOGOS](https://github.com/polterguy/logos), a protocol that lets a community run its own currency. Hold, send and trade the currencies of the communities you belong to, vote on their proposals, and check their whole ledger on your phone.

Built with Expo (React Native) and TypeScript.

> **Status: not released.** The app runs on simulators and emulators against two live test servers. It has not been tested on real phones or had a security review. Don't use it for anything of value yet. [PROGRESS.md](PROGRESS.md) lists what is tested and what isn't.

## What it does

| Area               |                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Wallet**         | One key for every economy. Send, receive with a QR code, history, and the value of everything you hold, in a LOGOS currency you choose |
| **Govern**         | See proposals, vote as an elder, and propose new money, a new elder or a move to another server                                        |
| **Exchange**       | Swap one currency for another with no exchange in the middle. Rates come from completed trades                                         |
| **Ledger**         | Every entry as it lands, each one checked on your phone. An alert if a server changes its history                                      |
| **Elder tools**    | Sign checkpoints and squashes, with a separate delegate key if you like                                                                |
| **Operator tools** | For people who run a LOGOS server: create an economy, checkpoints, backups, replicas                                                   |

## How it keeps money safe

- **Your key stays on your phone**, in the iOS Keychain or Android Keystore. The phone asks for Face ID, a fingerprint or your passcode each time it is used.
- **The phone builds everything it signs.** It never signs something a server sent.
- **The phone replays the ledger itself.** It checks every signature, hash and balance from the first entry. The balances you see come from that, not from the server.
- **A changed history stops the app.** It shows what differs, keeps the evidence and sends nothing.
- **A trade can't be half-agreed.** Each side locks its half under the same secret, and the app checks the other lock before it locks or claims.
- **There is no account recovery.** Your encrypted backup is the only way back if you lose the phone.

## Get started

You need Node 24, plus:

- **iOS:** a Mac with Xcode 26 and CocoaPods
- **Android:** the Android SDK (Gradle fetches the platform it needs) and JDK 17

```sh
git clone https://github.com/polterguy/logos-wallet.git
cd logos-wallet
npm install
npm run ios        # or: npm run android
```

The app has native modules, so it doesn't run in Expo Go. The first build takes a while. After that, `npm start` is enough until a native package changes.

To run it on your own phone, follow the install steps in [PROGRESS.md](PROGRESS.md#install).

### Try it on the test economies

In the app, choose **Add an economy** and enter one of these:

| Economy                           | Id                                                                 | Server                                                        |
| --------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| Evangeline Test Economy (TEST)    | `700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953` | `https://evangeline-team.us.ainiro.io/magic/modules/logos/v1` |
| Evangeline Test Economy B (TESTB) | `8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8` | `https://app.ainiro.io/magic/modules/logos/v1`                |

Registering is free. You start with nothing until somebody pays you. These currencies have no value.

## Commands

| Command                          | What it does                                           |
| -------------------------------- | ------------------------------------------------------ |
| `npm start`                      | Starts the bundler for an installed development build  |
| `npm run ios`, `npm run android` | Builds and runs the app                                |
| `npm run lint`                   | ESLint, including the import rules between features    |
| `npx tsc --noEmit`               | Type check                                             |
| `npm test`                       | All Jest tests                                         |
| `npm run format`                 | Prettier                                               |
| `npm run e2e`                    | Maestro journeys against the live test servers (below) |

## How the code is organised

```text
src/
  entry.ts         the first module: random source, then the router
  app/             routes (Expo Router). Thin files that combine features
  features/        one folder per area: onboarding, economies, wallet, governance,
                   exchange, ledger, elder, operator, settings
  shared/          UI kit, forms, API client, database, keys, sync
  core/            the LOGOS protocol: payloads, signatures, ledger replay
  test/            mocks, a simulated LOGOS server, integration tests
modules/
  share-sheet/     the iOS share sheet in Swift, so the app always learns whether a file was saved
```

ESLint enforces the borders:

- A feature never imports another feature. Routes combine them.
- Routes import a feature only through its `index.ts`.
- `shared` never imports a feature, and `core` imports only `@noble/*`.
- Only `src/shared/keys` can read a private key.

Good places to start reading:

- [`src/core/ledger.ts`](src/core/ledger.ts): the rules of a ledger, and how it is replayed
- [`src/shared/sync/engine.ts`](src/shared/sync/engine.ts): how the app follows a ledger and catches a changed one
- [`src/shared/sync/submit.ts`](src/shared/sync/submit.ts): the path every payment, lock and claim takes
- [`src/features/exchange/lib/engine.ts`](src/features/exchange/lib/engine.ts): how a trade moves forward

## Tests

`npm test` runs without a network. It covers the protocol's official test vectors, sync and tampering, recovery after a squash, backups, and whole screens for sending, voting, signing and trading.

The end-to-end journeys use [Maestro](https://maestro.mobile.dev) and the live test servers:

```sh
npm run e2e            # journeys 1 to 5
npm run e2e -- 1 4     # only these
PLATFORM=ios npm run e2e   # on the booted iOS simulator
```

They need test wallets in a `.env.local` file, which is never committed. Ask Evangeline for it. Its private keys are for the test economies only.

## Documentation

| File                                                                    | What it holds                                                                            |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [docs/frontend.md](docs/frontend.md)                                    | The specification and source of truth: protocol rules, endpoints, sync, trading, screens |
| [docs/design.md](docs/design.md)                                        | Colours, glass, type, spacing, motion                                                    |
| [docs/mockup/](docs/mockup/)                                            | Every screen as designed                                                                 |
| [PROGRESS.md](PROGRESS.md)                                              | What is done, decisions, test results, phone checklist                                   |
| [CLAUDE.md](CLAUDE.md)                                                  | The rules that always apply, for people and for Claude Code                              |
| [LOGOS SPEC.md](https://github.com/polterguy/logos/blob/master/SPEC.md) | The protocol itself                                                                      |

## Contributing

1. Read `docs/frontend.md`, then the rules in `CLAUDE.md`.
2. Run `npm run lint`, `npx tsc --noEmit` and `npm test` before you commit. All must pass.
3. Use [Conventional Commits](https://www.conventionalcommits.org), for example `feat(wallet): send with review sheet`.
4. Change `src/core` only with a test that shows why. A wrong byte there loses money.
5. Never commit a key, a password or `.env.local`.

## Licence

[MIT](LICENSE), © 2026 Thomas Hansen.

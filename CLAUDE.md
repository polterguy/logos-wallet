# Logos Wallet

The iOS and Android app for the LOGOS protocol ([polterguy/logos](https://github.com/polterguy/logos)): wallets, governance, foreign exchange and ledger verification across many independent economies. It is built with Expo (React Native) and TypeScript, in a development build with the New Architecture. Thomas Hansen owns the protocol; the app is fully open source.

## Read before working

- `docs/frontend.md`: the spec. It covers the stack, architecture, protocol rules, every endpoint, keys and backup, sync and verification, foreign exchange, screens and routes, the UI system, testing and the build order. **It is the source of truth.**
- `docs/design.md`: the visual rules and theme tokens (colours, glass, type, spacing, charts, motion).
- `docs/mockup/`: the designed screens, as source (`*.dc.html`) and pictures (`screens/*.png`). See its README. Where a mockup differs from frontend.md, frontend.md wins.
- `src/core/`: the LOGOS protocol, already built and tested (26 tests from the official test vectors). Use it for every payload, hash and signature.

Read `PROGRESS.md` first: it says what is done, what is not tested, and why some choices were made. The build order is in frontend.md §14. Before building a screen, open its picture in `docs/mockup/screens/` (and `screens/after/` for what its actions show), read its `.dc.html`, and check the real API response for it (frontend.md §4.3).

## Rules that always apply

- **Money safety first** (frontend.md §3):
  - Build every payload from the app's own data with `src/core`'s builders. Never sign anything a server sent.
  - Verify every response; on any mismatch stop and show the Verify alert, never retry silently.
  - Write only to the economy's home.
  - Save a trade's secret before locking.
- **Keys:** private keys and trade secrets live only in the Keychain/Keystore through `react-native-keychain`, never with a "current biometrics only" rule, and only `src/shared/keys` reads them (frontend.md §5.1). Never log, return, store elsewhere or send a key.
- **Modular monolith:** features in `src/features/<name>/`, file-based routes in `src/app/` that stay thin, shared code in `src/shared/`. At a feature's root there is only `index.ts`; everything else goes in `screens/`, `components/`, `queries/`, `schemas/`, `hooks/`, `lib/` or `test/`. A feature never imports another feature; route files combine them; `shared/` never imports a feature; `src/core` imports only `@noble/*`.
- **Glass:** only `src/shared/ui/glass.tsx` imports `@minalranjit/react-native-liquidglass` (pinned exact version). Content goes inside `<GlassBackdrop>`, floating glass beside it.
- **Styling:** only the tokens from design.md, as NativeWind classes. No inline colours, no raw Tailwind colours, no bracket values. New looks become variants in `src/shared/ui`.
- **Forms:** build every form from the shared form components (frontend.md §2.3), with a zod schema.
- **Feedback:** every action confirms itself on the screen where it happened: a toast plus a visible change, never navigation alone (frontend.md §11.3).
- **Amounts** are strings or `bigint` from the API to the screen. Only `formatAmount` makes display text.
- **Every size and large text:** no fixed heights on anything holding text; check compact, medium, expanded and spanned layouts, and text at 130% and 200% (frontend.md §11.6–11.7).
- **Performance:** animate only transform and opacity, with Reanimated; FlashList for long lists; ledger replay in batches off the render path.
- **Commits:** Conventional Commits, for example `feat(wallet): send with review sheet`.
- After making changes, run `npm run lint`, `npx tsc --noEmit` and `npm test`, and fix all errors.
- `src/entry.ts` must load `react-native-get-random-values` before anything else (frontend.md §1).

## Backend

- LOGOS test server: `https://evangeline-team.us.ainiro.io/magic/modules/logos/v1`, with the live test economy "Evangeline Test Economy" (TEST). See frontend.md §15. Some responses carry numbers, not strings: parse them as frontend.md §4.3 says.
- Second test server: `https://app.ainiro.io/magic/modules/logos/v1` ("Evangeline Test Economy B", TESTB). A real trade between the two economies has completed (frontend.md §15).
- Claim relay: built into every LOGOS server, at `<home>/watches`. Register each trade with the relays of both homes (frontend.md §4.4).
- Protocol reference: `SPEC.md` and `AGENTS.md` in polterguy/logos.
- Never put secrets, keys, passwords or tokens in code, docs or commits. `.env.local` is never committed.

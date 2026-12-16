# src/core: the LOGOS protocol

Pure TypeScript, with no React, React Native or Expo imports. It depends only on `@noble/curves` 1.9.x and `@noble/hashes` 1.8.x.

It covers:
- canonical payloads, and a builder for every operation that checks each field before signing;
- ES256 signing and verification (DER), PKCS#8 import and export;
- operation ids and entry hashes;
- ledger replay with every rule of SPEC 2 and 3, and state hashes;
- the exchange checks and pairing;
- amount parsing and formatting.

`test/vectors.test.ts` reproduces both of the protocol repo's test-vector files (`test/v1.json`, `test/exchange-v1.json`) byte for byte, including their invalid cases: 26 tests. Run them with `npm test -- src/core`.

Two runtime needs in the app:
- `crypto.getRandomValues`, for `createSecret`: import `react-native-get-random-values` first in `app/_layout.tsx`.
- `BigInt`, which Hermes has.

Change this code only with a test that shows why. A wrong byte here loses money.

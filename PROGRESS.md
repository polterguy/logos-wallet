# Progress

The next session reads this file first, then carries on at "What's left".

## Status

| Step (frontend.md §14) | State                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1. Project setup       | In progress: config, tokens, lint rules, Jest and the core tests are done; simulator and emulator checks are next |
| 2 to 14                | Not started                                                                                                       |

## Decisions

- **`app/` and `assets/` live in `src/`** (`src/app`, `src/assets`). Evangeline asked for this on 16 December 2026. It overrides the folder tree in frontend.md §2.1, which still shows `app/` at the root.
- **Inside a feature, only `index.ts` sits at the root.** Everything else has a folder: `screens/`, `components/`, `queries/`, `schemas/`, `hooks/` and `lib/`. Evangeline asked for this on 16 December 2026. frontend.md §2.1 still shows `queries.ts` and `schemas.ts` at the feature root.
- CLAUDE.md was missing from the folder at first; the one here is the handoff's, unchanged.
- `victory-native` is 42.0.1, not the latest 45: 43 and later need the renamed `react-native-skia` package, and Expo 58 manages `@shopify/react-native-skia` 2.14.0.
- `tailwind-merge` is 2.x because 3.x is for Tailwind 4. `react-dom` is pinned to 19.3.0 to match React; only Expo Router's own dependencies need it.
- The npm scripts set `EXPO_NO_DOTENV=1`, so the Expo CLI never loads the test keys from `.env.local`.
- The bundle id is `io.ainiro.logoswallet` on both platforms.
- `expo-hinge` 58 gives the hinge's angle and status but not its position, which frontend.md §11.6 expects. The spanned layout needs another way to find the hinge (step 13).

## For Evangeline

- frontend.md §2.1 and CLAUDE.md still describe the old folder layout (`app/` at the root, loose files in features). Update them if you want the docs to match.
- Check that you are happy with the bundle id before the first store build.

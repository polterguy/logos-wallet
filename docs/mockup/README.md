# Logos Wallet mockup screens

These are the design mockup's screens, exported from Claude Design. There are two parts:
- `*.dc.html` holds each screen's source: layout, every word, exact colours, sizes and spacing, sample data and interactions.
- `screens/*.png` holds a picture of each screen as it renders (390 × 844 for phones), so you can see how it should look and compare your build with it.
- `screens/after/*.png` shows a screen just after its main action was tapped: the toast and what stays on screen. frontend.md §11.3 lists every action and its feedback.

They are **reference only**. Never copy them into the app, import them, or try to run them: they need Claude Design's runtime, which isn't here.

## How to read a `.dc.html` file

- `<sc-if value="{{flag}}">` shows its content only when the value is true.
- `<sc-for list="{{rows}}" as="r">` repeats its content for each item.
- `{{name}}` inserts a value.
- `<dc-import name="TabBar" …>` places another mockup file inside this one. `TabBar.dc.html` is the floating tab bubble; the `Light*` and `Large*` files import a screen with `theme="light"` or `text-scale="1.3"`/`"1.6"`.
- The `<script>` at the bottom (`class Component extends DCLogic … renderVals()`) holds the sample data and the interactions: which tab or chip is selected, what a sheet shows, which toast appears, what typing does. Read it for realistic content and behaviour.
- Inline `style="…"` values come from `docs/design.md`. In the app they become NativeWind classes with the theme tokens, never inline styles. `var(--accent)` means the `accent` token, and `calc(15px * var(--fs,1))` means 15 at the system text scale.
- `class="card"` and other glass classes become `<Glass>` (frontend.md §11.1).

Where a mockup and `docs/frontend.md` disagree, **frontend.md wins**.

## Which file is which screen

| File | Screen | Route (frontend.md §10) |
| --- | --- | --- |
| **Wallet** | | |
| Main | Home: portfolio chart, holdings (one row per economy), recent | `(tabs)/wallet` |
| Profile | Level, stats and badges | `(tabs)/wallet/profile` |
| Send | Send, with the Review and sign sheet | `(tabs)/wallet/send` |
| ReviewSign | Review and sign, full screen | `(tabs)/wallet/review` |
| Receive | Receive QR | `(tabs)/wallet/receive` |
| History | History with filters | `(tabs)/wallet/history` |
| TransferDetail | One transfer | `(tabs)/wallet/transfer/[op]` |
| **Onboarding** | | |
| Welcome | Welcome | `(onboarding)/welcome` |
| CreateKey | Create key | `(onboarding)/create-key` |
| BackupKey | Back up key | `(onboarding)/backup` |
| RestoreBackup | Restore, with Import a key sheet | `(onboarding)/restore` |
| **Economies** | | |
| Economies | Economy list | `economies` |
| AddEconomy | Add economy | `economies/add` |
| EconomyDetail | Economy: charts, elders, home | `economies/[id]` |
| EconomySheet | The Switch economy sheet over Proposals | sheet |
| **Governance and elder tools** | | |
| Proposals | Pending, Executed, Rejected | `(tabs)/govern` |
| ProposalDetail | One proposal and its votes | `(tabs)/govern/proposal/[id]` |
| NewProposal | New proposal: mint, add elder, remove elder, move server | `(tabs)/govern/new` |
| Elders | Elders | `(tabs)/govern/elders` |
| ToSign | Checkpoints and squashes to sign | `elder/to-sign` |
| DelegateKey | Delegate key | `elder/delegate` |
| **Markets and trades** | | |
| Markets | Markets: Your pairs, All, Movers | `(tabs)/exchange` |
| Rates | Pair detail with candles | `(tabs)/exchange/pair/[a]-[b]` |
| Trades | Trades | `(tabs)/exchange/trades` |
| NewDeal | New deal | `(tabs)/exchange/deal/new` |
| CheckLock | Check their lock | `(tabs)/exchange/deal/[d]` |
| TradeDetail | Trade in progress or complete | `(tabs)/exchange/trade/[hashlock]` |
| TradeOneSide | Trade settled on one side only | `(tabs)/exchange/trade/[hashlock]` |
| **Ledger** | | |
| LiveLedger | Live ledger | `(tabs)/ledger` |
| Verify | Verify ledger: all good | `(tabs)/ledger/verify` |
| VerifyAlert | History mismatch | `(tabs)/ledger/verify` |
| Checkpoints | Checkpoints | `(tabs)/ledger/checkpoints` |
| **Settings and operator** | | |
| Settings | Settings, with the Notifications sheet | `(tabs)/settings` |
| Appearance | Dark, Light, System | `(tabs)/settings/appearance` |
| Contacts | Contacts, search, New contact sheet | `(tabs)/settings/contacts` |
| Operator | Operator tools | `operator` |
| Backups | Backups | `operator/backups` |
| **Feedback and states** | | |
| Splash | Launch, while Face ID unlocks | launch |
| HomeLoading | Home while loading (skeletons) | `(tabs)/wallet` |
| SyncProgress | Verifying: first sync and re-check | `(tabs)/ledger/verify` |
| SendSuccess | Sent | `(tabs)/wallet/sent` |
| SendFailed | Not sent | `(tabs)/wallet/sent` |
| OfflineHome | Home while offline | `(tabs)/wallet` |
| Toasts | The toast kinds | shared |
| **Large text (system text size)** | | |
| LargeHome | Home at 130% | |
| LargeSend | Send at 160% | |
| LargeMarkets | Markets at 130% | |
| LargeProposal | Proposal at 160% | |
| **Tablets, foldables and dual screens** | | |
| TabletTerminal | Tablet landscape, 1366 × 1024: rail + Markets, pair chart, Live ledger | |
| FoldOpen | Open foldable, 900 × 1080: rail + Proposals and a proposal | |
| DuoSpanned | Dual screen spanned, 1108 × 720: Home │ hinge │ a trade | |
| **Light mode** | | |
| LightHome, LightMarkets, LightPair, LightLedger, LightTrade, LightProposal, LightAppearance | The same screens in the Light theme | |
| **Shared** | | |
| TabBar | The floating glass tab bubble with the sliding pill | `(tabs)/_layout.tsx` |

## What the interactions show

Every control in the mockup does something, so the files also document behaviour:
- **Typing:** Send's amount updates "After sending", warns over 200 and blocks over the balance. Contacts search filters. The New proposal reason counts characters.
- **Filters and tabs:** History, Proposals, Markets, the range chips under charts, and New proposal types each change the content.
- **Sheets:** sign, switch economy, history filter, new contact, notifications, import a key.
- **Toasts:** every copy, save, sign, offline refusal and error. The tone (ok, info, warn, err) is in each call to `_act(text, tone)`.
- **Links:** every row and button that opens a screen is an `<a href="Other.dc.html">`, which gives the navigation map.

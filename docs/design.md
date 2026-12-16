# Logos Wallet: design

The visual rules and theme tokens. Use only these tokens, as NativeWind classes. The mockup screens in `mockup/` show them in use; their inline `style` values come from this file.

**The look:** a dark-first trading app (drawing on FTX's: navy-black, a cyan accent, solid gain and loss pills), set apart by **liquid glass** cards, controls and navigation. Gradients are barely there. It should feel premium and calm, with small, quick motion, and screenshots that make people want to use it.

---

## 1. Themes

The app defaults to **Dark**. Settings → Appearance offers Dark, Light and System. The choice is stored on the device. NativeWind's `dark:` variant and React Native Reusables' CSS variables carry both palettes.

### 1.1 Colour tokens

| Token | Dark | Light | Used for |
| --- | --- | --- | --- |
| `bg` | `#0A0D13` | `#EEF2F6` | Screen background |
| `card` | `#131922` | `#FFFFFF` | Solid surfaces (Reduce Transparency, sheets' base) |
| `muted` | `#1B2230` | `#EEF0EC` | Skeletons, hover, quiet fills |
| `ink` | `#ECF1F6` | `#14171A` | Main text |
| `ink2` | `#BAC4D0` | `#3D444B` | Labels, secondary text |
| `ink3` | `#8B97A8` | `#5C656D` | Hints, captions, timestamps |
| `line` | `#222B39` | `#DCE0DB` | Dividers between rows |
| `accent` | `#27C3E8` | `#0A7491` | Primary buttons, links, active tab, chart lines |
| `accent-ink` | `#03161D` | `#FFFFFF` | Text on `accent` |
| `accent-soft` | `#0D2B38` | `#DDF2F8` | Active tab pill, selected chips, accent chip background |
| `up` | `#1ED48D` | `#067647` | Gains, success |
| `up-soft` | `#0B2E21` | `#DCFAE6` | Gain chip background |
| `down` | `#FF5A72` | `#B42318` | Losses |
| `down-soft` | `#3A1420` | `#FEE4E2` | Loss chip background |
| `danger` | `#FF6B7F` | `#B42318` | Errors, destructive actions |
| `danger-soft` | `#3A1520` | `#FDECEA` | Error notice background |
| `warn` | `#F5B14C` | `#9A4705` | Warnings |
| `warn-soft` | `#33240E` | `#FDF1E2` | Warning notice background |
| `info` | `#93A9FF` | `#2F4FB3` | Information, proposals |
| `info-soft` | `#1A2244` | `#E6ECFB` | Info notice background |
| `pill-ink` | `#03161D` | `#FFFFFF` | Text on solid gain and loss pills |

### 1.2 Glass tokens

| Token | Dark | Light | Used for |
| --- | --- | --- | --- |
| `glass-card` | `rgba(30,39,54,.46)` | `rgba(255,255,255,.58)` | Card, input, secondary button and icon button fill |
| `glass-bar` | `rgba(19,25,34,.74)` | `rgba(255,255,255,.72)` | Tab bubble, toasts |
| `glass-edge` | `rgba(255,255,255,.11)` | `rgba(15,23,42,.09)` | The thin 1 px border on every glass surface |
| `glass-hi` | `rgba(255,255,255,.20)` | `rgba(255,255,255,.95)` | The 1 px inner highlight along the top edge |
| `amb` | `rgba(39,195,232,.08)` | `rgba(10,116,145,.07)` | The faint top-of-screen tint (§4) |
| `pri-mix` | 82% | 94% | How solid the primary button's accent is |

Contrast was checked for text in both themes; all body text meets 4.5:1. The light up-pill uses `pill-ink` (white) for that reason.

### 1.3 Setup (NativeWind + React Native Reusables)

```css
/* global.css */
@tailwind base; @tailwind components; @tailwind utilities;
:root {        /* light */
  --bg:#EEF2F6; --card:#FFFFFF; --muted:#EEF0EC; --ink:#14171A; --ink2:#3D444B; --ink3:#5C656D; --line:#DCE0DB;
  --accent:#0A7491; --accent-ink:#FFFFFF; --accent-soft:#DDF2F8; --up:#067647; --up-soft:#DCFAE6; --down:#B42318; --down-soft:#FEE4E2;
  --danger:#B42318; --danger-soft:#FDECEA; --warn:#9A4705; --warn-soft:#FDF1E2; --info:#2F4FB3; --info-soft:#E6ECFB; --pill-ink:#FFFFFF;
  --glass-card:rgba(255,255,255,.58); --glass-bar:rgba(255,255,255,.72); --glass-edge:rgba(15,23,42,.09); --glass-hi:rgba(255,255,255,.95); --amb:rgba(10,116,145,.07);
}
.dark:root {   /* dark, the default */
  --bg:#0A0D13; --card:#131922; --muted:#1B2230; --ink:#ECF1F6; --ink2:#BAC4D0; --ink3:#8B97A8; --line:#222B39;
  --accent:#27C3E8; --accent-ink:#03161D; --accent-soft:#0D2B38; --up:#1ED48D; --up-soft:#0B2E21; --down:#FF5A72; --down-soft:#3A1420;
  --danger:#FF6B7F; --danger-soft:#3A1520; --warn:#F5B14C; --warn-soft:#33240E; --info:#93A9FF; --info-soft:#1A2244; --pill-ink:#03161D;
  --glass-card:rgba(30,39,54,.46); --glass-bar:rgba(19,25,34,.74); --glass-edge:rgba(255,255,255,.11); --glass-hi:rgba(255,255,255,.20); --amb:rgba(39,195,232,.08);
}
```

In `tailwind.config.js`, map every token: `colors: { bg: 'var(--bg)', card: 'var(--card)', … }`, giving classes such as `bg-bg text-ink border-glass-edge`. React Native Reusables' own variables (`--background`, `--foreground`, `--primary`, `--border` …) point at these: `--background: var(--bg)`, `--primary: var(--accent)`, `--primary-foreground: var(--accent-ink)`. Charts read the same values from a `useTheme()` hook, because Skia can't read CSS variables.

## 2. Type

Load with `@expo-google-fonts`: **Inter** (400, 500, 600), **Space Grotesk** (500, 600, 700) and **JetBrains Mono** (400, 500).

| Style | Font | Size / line height | Weight | Used for |
| --- | --- | --- | --- | --- |
| `display` | Space Grotesk, tabular numbers | 40 / 44 | 600 | Portfolio total, big amount on Send |
| `title` | Space Grotesk | 22 / 28 | 600 | Screen titles in large headers, balance cards |
| `heading` | Space Grotesk | 18 / 24 | 600 | Card titles, sheet titles (19) |
| `body` | Inter | 15 / 21 | 400–500 | Default text, row titles (500) |
| `button` | Inter | 15 / 20 | 600 | Buttons |
| `label` | Inter | 13 / 18 | 500 | Field labels (`ink2`) |
| `sub` | Inter | 13 / 19 | 400 | Row subtitles, captions (`ink3`) |
| `small` | Inter | 12 / 16 | 400–600 | Chips, chart axes, footnotes |
| `tab` | Inter | 10.5 / 12 | 600 | Tab labels (not scaled with system text) |
| `mono` | JetBrains Mono, tabular numbers | 12–14 | 400–500 | Keys, hashes, amounts in lists, ledger rows |

- Amounts always use tabular numbers, so columns line up and rolling numbers don't jitter.
- Keys and hashes are mono and shortened in the middle (`MFkwEw…Rk3Q`, `7d1f…a0c2`), with the full value on tap.
- Every size scales with the system text size (§8), except tab labels.

## 3. Spacing, radius, size

| Token | Value |
| --- | --- |
| Screen padding | 16 (20 inside sheets) |
| Gap between cards | 12 |
| Gap inside a card | 10–14 |
| Row padding | 12 × 14 |
| Radius: card | 20 |
| Radius: sheet | 28 (top corners) |
| Radius: button, input | 12 |
| Radius: icon button | 10–12 |
| Radius: chip, pill, tab bubble | full (999); tab bubble 32 |
| Button height | min 48 (40 for small, in cards) |
| Input height | min 48 |
| Icon button | 40 × 40 (touch area at least 44) |
| Row height | min 56 |
| Tab bubble | 358 × 64, items 52 tall |
| Icons | 18–22, stroke 1.75 (2.25 when active in the tab bar), round caps and joins |

Heights are **minimums**: anything that holds text grows with it.

## 4. Surfaces

| Surface | Look |
| --- | --- |
| Screen | `bg`, plus a faint tint fading down from the top: `amb` at the top to transparent at 38% of the height |
| Card | Glass (`<Glass variant="card">`): `glass-card` fill, 1 px `glass-edge` border, 1 px `glass-hi` inner top highlight, radius 20, and a 5% white sheen fading diagonally from the top-left (160°, gone by 45%). Shadow: dark `0 12 30 -16 rgba(0,0,0,.8)`; light `0 10 28 -14 rgba(20,23,26,.18)` |
| Primary button | `accent` at `pri-mix` strength (slightly see-through), `accent-ink` text, a border of `accent` mixed 55% with white, inner top highlight, and a soft accent glow under it (`0 8 22 -10 accent`) |
| Secondary button | Glass like a card, `ink` text |
| Icon button | Glass, 40 × 40, radius 12 |
| Input | Glass like a card, radius 12, min height 48. Focus: `accent` border. Changed: amber (`warn`) border. Error: `danger` border |
| Chip / pill | Full radius, 12 px 600 text, min height 24. Tones: `accent-soft`/`accent`, `up-soft`/`up`, `down-soft`/`down`, `warn-soft`/`warn`, `info-soft`/`info`. Gain/loss pills in lists are glassy: the tone at about 22% over glass, with a light edge |
| Notice | A row with an icon, on the tone's `-soft` background, radius 14 |
| Sheet | Glass, `card` at 90%, radius 28 at the top, grabber 44 × 5, a dim of black at 45% behind it, max height 86% |
| Toast | Glass pill, `glass-bar`, radius 16, an icon badge in a 28 circle of the tone at 22%, 14 px 600 text, 62 below the top |
| Tab bubble | Glass capsule, `glass-bar`, 1 px border, the float shadow (dark `0 18 44 -10 rgba(0,0,0,.8)`), an `accent-soft` pill under the active item |
| Top edge | When content scrolls under the header, a 30 pt strip blurs it, fading out downwards (mask from 25% opaque to clear). It only appears once the content has scrolled |

## 5. Charts

| Chart | Style |
| --- | --- |
| Line (portfolio, rates) | 2 px `accent` line (or `up`/`down` by direction), with a soft halo: the same path at 6 px and 18% opacity under it. No area fill. The last point is a dot with a pulsing ring when the data is live |
| Sparkline | 1.5 px, `up` or `down`, 56 × 20 in rows |
| Bars (volume, transfers) | Translucent fill of the tone at 35%, a 2 px solid cap on top, radius 2 |
| Candles | Translucent body (`up` or `down` at 35%) with a 1 px solid stroke, 1 px wicks |
| Ring (vote progress, level) | 6 px track in `muted`, the arc in `accent` |
| Range picker | Segmented chips under the chart: 1D, 1W, 1M, 1Y, All (Pair: 1W, 1M, 3M, All) |
| Axes | `small` text in `ink3`, at most 3 gridlines in `line` |

Change chips always show an arrow and a sign: `▲ +3.1%`, `▼ −2.4%`.

## 6. Motion

| What | Motion |
| --- | --- |
| Press (buttons, rows, chips) | Scale to 0.96 in 140 ms, spring back |
| Tab pill | Slides to the new tab, 420 ms, spring with a little overshoot (`cubic-bezier(.3,1.25,.45,1)`); the active icon lifts 2 pt and its stroke goes 1.75 → 2.25 |
| Sheet | Slides up 420 ms (`cubic-bezier(.2,.9,.2,1)`), dim fades 300 ms; follows the finger |
| Toast | Fades and drops 14 pt into place, 300–450 ms, slight overshoot; stays 2.6 s |
| Appear (`rise`) | New content fades up 6 pt, 500 ms |
| Success (`pop`) | A tick scales 0.6 → 1.08 → 1, 600 ms, with a success haptic |
| Skeleton (`breathe`) | Opacity 0.4 ↔ 0.85, 1.4 s |
| Live dot (`pulse`) | An `up` ring growing to 7 pt and fading, 1.6 s |
| Numbers | Balances roll to the new value |
| Failure | The sheet shakes once |

Reduce Motion: every spring becomes a 200 ms fade. Animate only transform and opacity.

## 7. Iconography

- Line icons, 1.75 stroke, round caps.
- Names used in the mockups: wallet, swap, gov (bank columns), book (ledger), cog, send, recv, scan, qr, copy, link, check, x, alert, info, chev, back, down, plus, bell, eye, key, finger (biometric), lock, shield, user, users, server, mint, clock, refresh, hash, file, dl (download), trash, pen, phone, sun, moon, wifioff.
- Use `lucide-react-native` equivalents.
- Avatars are 32–40 circles with 1–2 letters, tinted with a tone's soft colour (economies: HB accent, OA info, RT warn, MC accent).

## 8. Every size and large text

The layout rules, and the large-text and screen-size mockups, are in frontend.md §11.6–11.7. Visually:
- Content keeps a maximum width (560 for forms and details, 720 for lists), centred on wide screens.
- On tablets the tab bubble becomes a glass rail on the left, 80 wide, with the same pill.
- Panes are separate glass-free columns with a 1 px `line` between them; nothing is drawn under a hinge.
- At large text sizes, rows stack instead of truncating, and buttons wrap onto two lines.

## 9. Writing

- Plain words, sentence case, no jargon on screen. Say "Sent 250.00 HBR to Bob's Bakery", not "Transfer operation accepted".
- Every error says what happened and what to do, and says "Nothing left your wallet" when that's true.
- Amounts always carry the symbol. Times are relative under a day ("2 min ago"), then dates ("Wed 09 Dec").
- Never show a fiat value. Values are in a LOGOS currency the person picks.

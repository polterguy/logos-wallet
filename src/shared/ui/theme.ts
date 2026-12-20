import { vars } from 'nativewind';
import { useColorScheme } from 'react-native';
import { usePreferences } from '@/shared/stores/preferences';

/** The design.md tokens for code that can't read CSS variables (Skia, icons). A test keeps them equal to global.css. */
export const palettes = {
  dark: {
    bg: '#0A0D13',
    card: '#131922',
    muted: '#1B2230',
    ink: '#ECF1F6',
    ink2: '#BAC4D0',
    ink3: '#8B97A8',
    line: '#222B39',
    accent: '#27C3E8',
    'accent-ink': '#03161D',
    'accent-soft': '#0D2B38',
    up: '#1ED48D',
    'up-soft': '#0B2E21',
    down: '#FF5A72',
    'down-soft': '#3A1420',
    danger: '#FF6B7F',
    'danger-soft': '#3A1520',
    warn: '#F5B14C',
    'warn-soft': '#33240E',
    info: '#93A9FF',
    'info-soft': '#1A2244',
    'pill-ink': '#03161D',
    'glass-card': 'rgba(30, 39, 54, 0.46)',
    'glass-bar': 'rgba(19, 25, 34, 0.74)',
    'glass-edge': 'rgba(255, 255, 255, 0.11)',
    'glass-hi': 'rgba(255, 255, 255, 0.2)',
    amb: 'rgba(39, 195, 232, 0.08)',
    'up-glass': 'rgba(30, 212, 141, 0.22)',
    'down-glass': 'rgba(255, 90, 114, 0.22)',
    'warn-glass': 'rgba(245, 177, 76, 0.22)',
    'info-glass': 'rgba(147, 169, 255, 0.22)',
    'accent-fill': 'rgba(39, 195, 232, 0.82)',
    'accent-edge': '#88DEF2',
    sheet: 'rgba(19, 25, 34, 0.9)',
    dim: 'rgba(0, 0, 0, 0.45)',
  },
  light: {
    bg: '#EEF2F6',
    card: '#FFFFFF',
    muted: '#EEF0EC',
    ink: '#14171A',
    ink2: '#3D444B',
    ink3: '#5C656D',
    line: '#DCE0DB',
    accent: '#0A7491',
    'accent-ink': '#FFFFFF',
    'accent-soft': '#DDF2F8',
    up: '#067647',
    'up-soft': '#DCFAE6',
    down: '#B42318',
    'down-soft': '#FEE4E2',
    danger: '#B42318',
    'danger-soft': '#FDECEA',
    warn: '#9A4705',
    'warn-soft': '#FDF1E2',
    info: '#2F4FB3',
    'info-soft': '#E6ECFB',
    'pill-ink': '#FFFFFF',
    'glass-card': 'rgba(255, 255, 255, 0.58)',
    'glass-bar': 'rgba(255, 255, 255, 0.72)',
    'glass-edge': 'rgba(15, 23, 42, 0.09)',
    'glass-hi': 'rgba(255, 255, 255, 0.95)',
    amb: 'rgba(10, 116, 145, 0.07)',
    'up-glass': 'rgba(6, 118, 71, 0.22)',
    'down-glass': 'rgba(180, 35, 24, 0.22)',
    'warn-glass': 'rgba(154, 71, 5, 0.22)',
    'info-glass': 'rgba(47, 79, 179, 0.22)',
    'accent-fill': 'rgba(10, 116, 145, 0.94)',
    'accent-edge': '#7CB5C4',
    sheet: 'rgba(255, 255, 255, 0.9)',
    dim: 'rgba(0, 0, 0, 0.45)',
  },
} as const;

export type ColorToken = keyof (typeof palettes)['dark'];

/** The same colour with another strength, for chart fills and halos. */
export const alpha = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;

/**
 * The theme the person chose. The phone's own scheme counts only for "System": iOS also reports the scheme of windows
 * that aren't ours, such as the share sheet, and the app must not follow those.
 */
export function useTheme() {
  const phone = useColorScheme() === 'light' ? 'light' : 'dark';
  const choice = usePreferences((s) => s.theme);
  const scheme: 'light' | 'dark' = choice === 'system' ? phone : choice;
  return { scheme, colors: palettes[scheme] as Record<ColorToken, string> };
}

/** React Native Reusables' names for our tokens, as in global.css. */
export const ALIASES = {
  background: 'bg',
  foreground: 'ink',
  'card-foreground': 'ink',
  popover: 'card',
  'popover-foreground': 'ink',
  primary: 'accent',
  'primary-foreground': 'accent-ink',
  secondary: 'glass-card',
  'secondary-foreground': 'ink',
  'accent-foreground': 'accent-ink',
  'muted-foreground': 'ink3',
  destructive: 'danger',
  'destructive-soft': 'danger-soft',
  border: 'glass-edge',
  input: 'glass-card',
  ring: 'accent',
} as const satisfies Record<string, ColorToken>;

const withAliases = (p: Record<ColorToken, string>) => ({
  ...p,
  ...Object.fromEntries(Object.entries(ALIASES).map(([name, token]) => [name, p[token]])),
});
const variables = (p: Record<string, string>) =>
  vars(Object.fromEntries(Object.entries(p).map(([k, v]) => [`--${k}`, v])));
/** The tokens as CSS variables, for the root view. */
export const themeVariables = {
  dark: variables(withAliases(palettes.dark)),
  light: variables(withAliases(palettes.light)),
};

import { useColorScheme } from 'nativewind';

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
    'glass-hi': 'rgba(255, 255, 255, 0.2)',
    amb: 'rgba(39, 195, 232, 0.08)',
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
    'glass-hi': 'rgba(255, 255, 255, 0.95)',
    amb: 'rgba(10, 116, 145, 0.07)',
  },
} as const;

export type ColorToken = keyof (typeof palettes)['dark'];

/** The same colour with another strength, for chart fills and halos. */
export const alpha = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;

export function useTheme() {
  const scheme: 'light' | 'dark' = useColorScheme().colorScheme === 'light' ? 'light' : 'dark';
  return { scheme, colors: palettes[scheme] as Record<ColorToken, string> };
}

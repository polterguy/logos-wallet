import { colorScheme } from 'nativewind';
import { create } from 'zustand';
import { getSetting, setSetting } from '@/shared/db/settings';

export type ThemeChoice = 'dark' | 'light' | 'system';
type Values = {
  theme: ThemeChoice;
  haptics: boolean;
  reduceMotion: boolean;
  hideBalances: boolean;
  valueIn: string;
  name: string;
};
type Preferences = Values & { hydrate: () => void; update: (p: Partial<Values>) => void };

const DEFAULTS: Values = {
  theme: 'dark',
  haptics: true,
  reduceMotion: false,
  hideBalances: false,
  valueIn: '',
  name: '',
};

/** Choices about how the app looks, kept in the settings table. */
export const usePreferences = create<Preferences>((set) => ({
  ...DEFAULTS,
  hydrate: () => {
    let stored: Partial<Values> = {};
    try {
      stored = JSON.parse(getSetting('preferences') ?? '{}') as Partial<Values>;
    } catch {
      // unreadable preferences fall back to the defaults
    }
    const values = { ...DEFAULTS, ...stored };
    colorScheme.set(values.theme);
    set(values);
  },
  update: (p) =>
    set((s) => {
      const values: Values = {
        theme: s.theme,
        haptics: s.haptics,
        reduceMotion: s.reduceMotion,
        hideBalances: s.hideBalances,
        valueIn: s.valueIn,
        name: s.name,
        ...p,
      };
      setSetting('preferences', JSON.stringify(values));
      if (p.theme) colorScheme.set(p.theme);
      return values;
    }),
}));

import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { usePreferences, type ThemeChoice } from '@/shared/stores/preferences';
import { Glass, Grow, AppIcon, Pressable, Screen, SwitchRow, Text, type IconName } from '@/shared/ui';
import { themeVariables } from '@/shared/ui/theme';

const CHOICES: { value: ThemeChoice; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'phone' },
];

/** A tiny screen in the theme's own tokens. */
const Swatch = ({ theme, className }: { theme: 'light' | 'dark'; className?: string }) => (
  <View style={themeVariables[theme]} className={cn('flex-1', className)}>
    <View className="flex-1 gap-1.5 bg-bg p-2">
      <View className="h-6 rounded-lg bg-card" />
      <View className="h-2 w-3/5 rounded-full bg-accent" />
      <View className="h-2 w-2/5 rounded-full bg-muted" />
    </View>
  </View>
);

export function AppearanceScreen() {
  const p = usePreferences();
  return (
    <Screen title="Appearance" back tabBar={false}>
      <Text variant="label">Theme</Text>
      <View className="flex-row flex-wrap gap-2.5" accessibilityRole="radiogroup">
        {CHOICES.map((c) => {
          const on = p.theme === c.value;
          return (
            <Grow key={c.value} base={96}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={c.label}
                accessibilityState={{ checked: on }}
                onPress={() => p.update({ theme: c.value })}
              >
                <Glass className={cn('gap-2 p-2 pb-2.5', on && 'border-2 border-accent')}>
                  <View className="h-24 flex-row overflow-hidden rounded-control">
                    {c.value === 'system' ? (
                      <>
                        <Swatch theme="light" />
                        <Swatch theme="dark" />
                      </>
                    ) : (
                      <Swatch theme={c.value} />
                    )}
                  </View>
                  <View className="flex-row flex-wrap items-center justify-center gap-1.5">
                    <AppIcon name={c.icon} size={16} />
                    <Text variant="chip">{c.label}</Text>
                  </View>
                </Glass>
              </Pressable>
            </Grow>
          );
        })}
      </View>
      <Text variant="small">
        Dark is the default. System follows your phone, and switches with it at sunset if your phone does. Try
        them: this screen changes as you tap.
      </Text>
      <Glass>
        <SwitchRow
          title="Reduce motion"
          subtitle="Use fades instead of springs. Follows your phone"
          value={p.reduceMotion}
          onChange={(reduceMotion) => p.update({ reduceMotion })}
        />
        <View className="h-px bg-line" />
        <SwitchRow
          title="Haptics"
          subtitle="On confirmations and errors"
          value={p.haptics}
          onChange={(haptics) => p.update({ haptics })}
        />
        <View className="h-px bg-line" />
        <SwitchRow
          title="Hide balances"
          subtitle="Tap a balance to show it"
          value={p.hideBalances}
          onChange={(hideBalances) => p.update({ hideBalances })}
        />
      </Glass>
    </Screen>
  );
}

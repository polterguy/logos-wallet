import { router } from 'expo-router';
import { View } from 'react-native';
import { useProgressRows } from '@/shared/db/hooks';
import { initials } from '@/shared/lib/format';
import { levelOf } from '@/shared/lib/progress';
import { usePreferences } from '@/shared/stores/preferences';
import { Pressable, Ring, Text } from '@/shared/ui';

export function ProfileButton() {
  const xp = useProgressRows().reduce((n, r) => n + r.xp, 0);
  const level = levelOf(xp);
  const name = usePreferences((s) => s.name) || 'My wallet';
  return (
    <Pressable
      className="max-w-full self-start"
      accessibilityLabel={`${name}, level ${level.level}, ${level.name}. Open your profile`}
      onPress={() => router.push('/wallet/profile')}
    >
      <View className="flex-row items-center gap-2.5">
        <Ring value={level.progress} size={40} stroke={3} label={`Level ${level.level}`}>
          <Text variant="chip" maxFontSizeMultiplier={1}>
            {initials(name).slice(0, 1)}
          </Text>
        </Ring>
        <View className="shrink">
          <Text variant="button">{name}</Text>
          <Text variant="chip" tone="accent">{`Level ${level.level} · ${level.name}`}</Text>
        </View>
      </View>
    </Pressable>
  );
}

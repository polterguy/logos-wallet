import { useEffect, useState } from 'react';
import { Modal, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/shared/lib/cn';
import { useLayout } from '@/shared/lib/layout';
import { useLessMotion } from '@/shared/lib/motion';
import { useChrome } from '@/shared/stores/chrome';
import { Glass } from '@/shared/ui/glass';
import { AppIcon, type IconName } from '@/shared/ui/blocks/app-icon';
import { Pressable } from '@/shared/ui/pressable';
import { Text } from '@/shared/ui/text';

export type TabItem = { key: string; label: string; icon: IconName };
type Props = { items: TabItem[]; active: number; onSelect: (index: number) => void };

const MOVE = { duration: 420, easing: Easing.bezier(0.3, 1.25, 0.45, 1) };
const BUBBLE = { width: 358, padding: 8 };
const RAIL_ITEM = 64;

/** The floating glass bubble on phones, or the rail on wide windows. The pill slides to the active tab. */
export function TabBar({ items, active, onSelect }: Props) {
  const { rail, dual } = useLayout();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { backdropId, tabBar } = useChrome();
  const [peek, setPeek] = useState<TabItem | null>(null);
  const less = useLessMotion();

  const bubble = Math.min((dual ? width / 2 : width) - 32, BUBBLE.width);
  const step = rail ? RAIL_ITEM : (bubble - BUBBLE.padding * 2 - 2) / items.length;
  const at = useSharedValue(active * step);
  useEffect(() => at.set(less ? active * step : withTiming(active * step, MOVE)), [active, step, less, at]);
  const pill = useAnimatedStyle(() => ({
    transform: rail ? [{ translateY: at.get() }] : [{ translateX: at.get() }],
  }));

  const tabs = items.map((t, i) => (
    <Tab
      key={t.key}
      item={t}
      on={i === active}
      rail={rail}
      onPress={() => onSelect(i)}
      onLongPress={() => setPeek(t)}
    />
  ));
  const label = (
    <Modal transparent visible={!!peek} animationType="fade" onRequestClose={() => setPeek(null)}>
      <Pressable
        className="flex-1 items-center justify-center bg-dim"
        accessibilityLabel="Close"
        onPress={() => setPeek(null)}
      >
        {peek ? (
          <View className="items-center gap-3 rounded-card bg-card p-8">
            <AppIcon name={peek.icon} size={56} color="accent" />
            <Text variant="title">{peek.label}</Text>
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );

  if (rail) {
    return (
      <View
        className="w-rail border-r border-line bg-bg"
        style={{ paddingTop: insets.top + 12, paddingLeft: insets.left }}
        accessibilityRole="tablist"
      >
        <Glass variant="bar" radius={28} className="mx-2 py-2">
          <Animated.View
            style={[{ position: 'absolute', top: 8, left: 6, right: 6, height: RAIL_ITEM - 6 }, pill]}
          >
            <View className="flex-1 rounded-card bg-accent-soft" />
          </Animated.View>
          {tabs}
        </Glass>
        {label}
      </View>
    );
  }
  if (!tabBar) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 items-center"
      style={{ bottom: Math.max(insets.bottom - 8, 0) + 12, right: dual ? width / 2 : 0 }}
    >
      <Glass
        variant="bar"
        backdropId={backdropId}
        style={{ width: bubble, paddingHorizontal: BUBBLE.padding }}
        className="h-16 flex-row items-center"
      >
        <Animated.View
          style={[{ position: 'absolute', left: BUBBLE.padding, width: step, height: 52 }, pill]}
        >
          <View className="flex-1 rounded-full bg-accent-soft" />
        </Animated.View>
        <View className="flex-1 flex-row" accessibilityRole="tablist">
          {tabs}
        </View>
      </Glass>
      {label}
    </View>
  );
}

function Tab({
  item,
  on,
  rail,
  onPress,
  onLongPress,
}: {
  item: TabItem;
  on: boolean;
  rail: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => lift.set(withTiming(on ? 1 : 0, { duration: 350 })), [on, lift]);
  const raised = useAnimatedStyle(() => ({
    transform: [{ translateY: -2 * lift.get() }, { scale: 1 + 0.08 * lift.get() }],
  }));
  return (
    <Pressable
      className={cn(!rail && 'flex-1')}
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={0}
    >
      <View className={cn('items-center justify-center gap-1', rail ? 'h-16' : 'h-13')}>
        <Animated.View style={raised}>
          <AppIcon name={item.icon} size={22} color={on ? 'accent' : 'ink3'} strokeWidth={on ? 2.25 : 1.75} />
        </Animated.View>
        <Text variant="tab" tone={on ? 'accent' : 'ink3'} maxFontSizeMultiplier={1} numberOfLines={1}>
          {item.label}
        </Text>
      </View>
    </Pressable>
  );
}

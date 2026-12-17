import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { cn } from '@/shared/lib/cn';
import { haptic } from '@/shared/lib/haptics';
import { useLessMotion } from '@/shared/lib/motion';
import { AppIcon } from './app-icon';
import { Screen } from './screen';
import { Text } from '@/shared/ui/text';

export type StatusScreenProps = {
  ok: boolean;
  title: string;
  /** The amount in large type, with its symbol. */
  amount?: { value: string; symbol: string };
  message: string;
  children?: ReactNode;
  footer: ReactNode;
};

/** The end of a money action: Sent, Not sent, Claimed, Refunded. */
export function StatusScreen({ ok, title, amount, message, children, footer }: StatusScreenProps) {
  const less = useLessMotion();
  const scale = useSharedValue(less ? 1 : 0.6);
  useEffect(() => {
    if (ok) haptic.success();
    else haptic.error();
    if (!less) scale.set(withSequence(withTiming(1.08, { duration: 420 }), withTiming(1, { duration: 180 })));
  }, [ok, less, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Screen footer={footer} testID={ok ? 'status-ok' : 'status-failed'}>
      <View className="items-center gap-3 pb-2 pt-20" accessibilityLiveRegion="polite">
        <Animated.View style={pop}>
          <View
            className={cn(
              'size-28 items-center justify-center rounded-full border',
              ok ? 'border-up bg-up-glass' : 'border-danger bg-down-glass',
            )}
          >
            <AppIcon name={ok ? 'check' : 'x'} size={52} color={ok ? 'up' : 'danger'} strokeWidth={2} />
          </View>
        </Animated.View>
        <Text variant="title" align="center" accessibilityRole="header" className="pt-2 text-title">
          {title}
        </Text>
        {amount ? <BigAmount {...amount} /> : null}
        <Text variant="sub" tone="ink2" align="center" className="max-w-xs">
          {message}
        </Text>
      </View>
      {children}
    </Screen>
  );
}

/** An amount in display type with its symbol beside it, wrapping under it when large. */
export function BigAmount({
  value,
  symbol,
  align = 'center',
}: {
  value: string;
  symbol: string;
  align?: 'center' | 'left';
}) {
  return (
    <View
      className={cn('flex-row flex-wrap items-baseline gap-x-2', align === 'center' && 'justify-center')}
      accessible
      accessibilityLabel={`${value} ${symbol}`}
    >
      <Text variant="display" adjustsFontSizeToFit numberOfLines={1} className="shrink">
        {value}
      </Text>
      <Text variant="heading" className="font-inter text-ink3">
        {symbol}
      </Text>
    </View>
  );
}

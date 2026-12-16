import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useOnline } from '@/shared/api/online';
import { cn } from '@/shared/lib/cn';
import { useLessMotion } from '@/shared/lib/motion';
import { ago } from '@/shared/lib/time';
import { Button } from './button';
import { Glass } from './glass';
import { Icon, type IconName } from './icon';
import { Text } from './text';

/** A quiet block in the shape of what is loading. Size it with classes. */
export function Skeleton({ className }: { className?: string }) {
  const opacity = useSharedValue(0.4);
  const less = useLessMotion();
  useEffect(() => {
    if (!less)
      opacity.set(
        withRepeat(withSequence(withTiming(0.85, { duration: 700 }), withTiming(0.4, { duration: 700 })), -1),
      );
    return () => cancelAnimation(opacity);
  }, [less, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className={cn('h-4 rounded-lg bg-muted', className)} />
    </Animated.View>
  );
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <View className="gap-4" accessible accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <View className="grow gap-2">
            <Skeleton className="w-40" />
            <Skeleton className="h-3 w-24" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Offline, or one server not answering (frontend.md 11.5). */
export function ConnectionBanner({
  verifiedAt,
  unreachable,
  onRetry,
}: {
  verifiedAt?: number;
  unreachable?: string;
  onRetry?: () => void;
}) {
  const online = useOnline((s) => s.online);
  if (online && !unreachable) return null;
  const when = verifiedAt ? `Balances verified ${ago(verifiedAt)}. ` : '';
  return (
    <Glass
      variant="card"
      className="flex-row flex-wrap items-center gap-3 border-warn p-3.5"
      accessibilityLiveRegion="polite"
    >
      <View className="size-9 items-center justify-center rounded-full bg-warn-soft">
        <Icon name="wifioff" size={18} color="warn" />
      </View>
      <View className="shrink grow basis-40 gap-0.5">
        <Text variant="strong">{online ? `${unreachable} isn't answering` : "You're offline"}</Text>
        <Text variant="sub">{`${when}Receiving by QR still works.`}</Text>
      </View>
      {onRetry ? <Button size="small" variant="secondary" label="Retry" onPress={onRetry} /> : null}
    </Glass>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: string;
  action?: React.ReactNode;
}) {
  return (
    <View className="items-center gap-3 px-4 py-12">
      <View className="size-14 items-center justify-center rounded-full bg-accent-soft">
        <Icon name={icon} size={26} color="accent" />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {children ? (
        <Text variant="sub" align="center" className="max-w-xs">
          {children}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

/** A green dot with a growing ring: data that updates by itself. */
export function LiveDot() {
  const t = useSharedValue(0);
  const less = useLessMotion();
  useEffect(() => {
    if (!less) t.set(withRepeat(withTiming(1, { duration: 1600 }), -1));
    return () => cancelAnimation(t);
  }, [less, t]);
  const ring = useAnimatedStyle(() => ({
    opacity: (1 - t.get()) * 0.6,
    transform: [{ scale: 1 + t.get() * 1.8 }],
  }));
  return (
    <View className="size-2">
      <Animated.View style={ring} className="absolute size-2 rounded-full bg-up" />
      <View className="size-2 rounded-full bg-up" />
    </View>
  );
}

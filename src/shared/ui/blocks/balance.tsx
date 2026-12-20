import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { cn } from '@/shared/lib/cn';
import { useLessMotion } from '@/shared/lib/motion';
import { usePreferences } from '@/shared/stores/preferences';
import { Pressable } from '@/shared/ui/pressable';
import { Text, type TextProps } from '@/shared/ui/text';

/** Hides amounts when the person asked for that; a tap shows this one. */
export function useHidden() {
  const hide = usePreferences((s) => s.hideBalances);
  const [shown, setShown] = useState(false);
  return { hidden: hide && !shown, toggle: hide ? () => setShown(!shown) : undefined };
}
export const MASK = '••••';

/** A balance whose changed digits roll into place. Screen readers get the whole number. */
export function Rolling({
  value,
  variant = 'display',
  className,
}: {
  value: string;
  variant?: TextProps['variant'];
  className?: string;
}) {
  const less = useLessMotion();
  return (
    <View
      className={cn('shrink flex-row flex-wrap', className)}
      accessible
      accessibilityLabel={value}
      accessibilityLiveRegion="polite"
    >
      {[...value].map((c, i) => (
        // Counted from the right, so a digit keeps its place when the number gets longer.
        <Animated.View
          key={`${value.length - i}${c}`}
          entering={less ? FadeIn.duration(200) : FadeInDown.duration(320)}
          exiting={FadeOut.duration(80)}
        >
          <Text variant={variant}>{c}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

/** The large total at the top of Home. */
export function TotalBalance({ value, symbol }: { value: string; symbol: string }) {
  const { hidden, toggle } = useHidden();
  const body = (
    <View className="flex-row flex-wrap items-baseline gap-x-2">
      {hidden ? <Text variant="display">{MASK}</Text> : <Rolling value={value} />}
      <Text variant="heading" className="font-inter text-ink3">
        {symbol}
      </Text>
    </View>
  );
  return toggle ? (
    <Pressable
      onPress={toggle}
      scaleTo={0.99}
      accessibilityLabel={hidden ? 'Balance hidden. Tap to show' : `${value} ${symbol}. Tap to hide`}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

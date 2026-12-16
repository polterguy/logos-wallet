import type { ReactNode } from 'react';
import { Pressable as RNPressable, type PressableProps as RNPressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useLessMotion } from '@/shared/lib/motion';

export type PressableProps = Omit<RNPressableProps, 'children' | 'style'> & {
  children?: ReactNode;
  className?: string;
  scaleTo?: number;
};

/** Everything tappable: shrinks a little under the finger and springs back. */
export function Pressable({
  children,
  className,
  scaleTo = 0.96,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps) {
  const scale = useSharedValue(1);
  const less = useLessMotion();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <RNPressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={4}
      onPressIn={(e) => {
        if (!less) scale.set(withTiming(scaleTo, { duration: 140 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { damping: 14, stiffness: 260 }));
        onPressOut?.(e);
      }}
      {...rest}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      className={className}
    >
      <Animated.View style={style}>{children}</Animated.View>
    </RNPressable>
  );
}

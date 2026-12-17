import * as ProgressPrimitive from '@rn-primitives/progress';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { cn } from '@/shared/lib/cn';

type ProgressProps = React.ComponentProps<typeof ProgressPrimitive.Root> & { indicatorClassName?: string };

/** React Native Reusables' Progress, from 0 to 100. The bar slides instead of growing: only transforms are animated (design.md 6). */
function Progress({ className, value, indicatorClassName, ...props }: ProgressProps) {
  const at = Math.min(100, Math.max(0, value ?? 0));
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(`${at - 100}%` as `${number}%`, { duration: 300 }) }],
  }));
  return (
    <ProgressPrimitive.Root
      value={at}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}
      {...props}
    >
      <ProgressPrimitive.Indicator className="size-full">
        <Animated.View
          style={slide}
          className={cn('size-full rounded-full bg-primary', indicatorClassName)}
        />
      </ProgressPrimitive.Indicator>
    </ProgressPrimitive.Root>
  );
}

export { Progress };

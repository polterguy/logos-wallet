import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { useLessMotion } from '@/shared/lib/motion';

/** React Native Reusables' Skeleton with the slow `breathe` of design.md 6. */
function Skeleton({ className, ...props }: React.ComponentProps<typeof View> & React.RefAttributes<View>) {
  const less = useLessMotion();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn('h-4 rounded-lg bg-muted', less ? 'opacity-60' : 'animate-breathe', className)}
      {...props}
    />
  );
}

export { Skeleton };

import * as LabelPrimitive from '@rn-primitives/label';
import { cn } from '@/shared/lib/cn';
import { textVariants } from '@/shared/ui/text';

/** React Native Reusables' Label, in the `label` type style. */
function Label({
  className,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Text>) {
  return (
    <LabelPrimitive.Root
      className={cn('flex-row items-center gap-2', disabled && 'opacity-50')}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
    >
      <LabelPrimitive.Text className={cn(textVariants({ variant: 'label' }), className)} {...props} />
    </LabelPrimitive.Root>
  );
}

export { Label };

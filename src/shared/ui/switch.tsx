import * as SwitchPrimitives from '@rn-primitives/switch';
import { cn } from '@/shared/lib/cn';

/** React Native Reusables' Switch at the mockup's size. */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitives.Root>) {
  return (
    <SwitchPrimitives.Root
      className={cn(
        'h-7 w-12 shrink-0 flex-row items-center rounded-full px-0.5',
        props.checked ? 'bg-primary' : 'bg-line',
        props.disabled && 'opacity-50',
        className,
      )}
      hitSlop={10}
      {...props}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          'size-6 rounded-full bg-knob transition-transform',
          props.checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </SwitchPrimitives.Root>
  );
}

export { Switch };

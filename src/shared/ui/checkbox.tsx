import * as CheckboxPrimitive from '@rn-primitives/checkbox';
import { Check } from 'lucide-react-native';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';

/** React Native Reusables' Checkbox. */
function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        'size-6 shrink-0 overflow-hidden rounded-md border',
        props.checked ? 'border-primary' : 'border-muted-foreground',
        props.disabled && 'opacity-50',
        className,
      )}
      hitSlop={12}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="size-full items-center justify-center bg-primary">
        <Icon as={Check} size={16} strokeWidth={2.5} className="text-primary-foreground" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };

import * as TogglePrimitive from '@rn-primitives/toggle';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/cn';
import { GlassFill } from '@/shared/ui/glass';
import { TextClassContext } from '@/shared/ui/text';

// React Native Reusables' Toggle: `outline` is a loose glass chip, `default` one part of an even row.
const toggleVariants = cva('min-h-8 flex-row items-center justify-center gap-2 px-3.5 py-1', {
  variants: {
    variant: { default: 'rounded-lg', outline: 'rounded-full border border-border' },
    pressed: { true: 'border-transparent bg-foreground', false: '' },
  },
  defaultVariants: { variant: 'default', pressed: false },
});
const toggleTextVariants = cva('font-sans-semibold text-small', {
  variants: {
    variant: { default: 'text-muted-foreground', outline: 'text-ink2' },
    pressed: { true: 'text-background', false: '' },
  },
  defaultVariants: { variant: 'default', pressed: false },
});
type ToggleVariant = Pick<VariantProps<typeof toggleVariants>, 'variant'>;

function Toggle({
  className,
  variant,
  children,
  ...props
}: Omit<React.ComponentProps<typeof TogglePrimitive.Root>, 'children'> &
  ToggleVariant & { children?: React.ReactNode }) {
  return (
    <TextClassContext.Provider value={toggleTextVariants({ variant, pressed: props.pressed })}>
      <TogglePrimitive.Root
        className={cn(
          toggleVariants({ variant, pressed: props.pressed }),
          props.disabled && 'opacity-50',
          className,
        )}
        hitSlop={6}
        {...props}
      >
        {variant === 'outline' && !props.pressed ? <GlassFill variant="control" radius={999} /> : null}
        {children}
      </TogglePrimitive.Root>
    </TextClassContext.Provider>
  );
}

export { Toggle, toggleTextVariants, toggleVariants };
export type { ToggleVariant };

import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { TextClassContext } from '@/shared/ui/text';

// React Native Reusables' Badge, in the chip tones of design.md 4. `gain` and `loss` are the glassy pills.
const badgeVariants = cva(
  'min-h-chip shrink-0 flex-row items-center justify-center gap-1 self-start rounded-full border border-transparent px-2.5 py-0.5',
  {
    variants: {
      variant: {
        accent: 'bg-accent-soft',
        info: 'bg-info-soft',
        warn: 'bg-warn-soft',
        up: 'bg-up-soft',
        down: 'bg-down-soft',
        danger: 'bg-destructive-soft',
        gain: 'border-up-glass bg-up-glass',
        loss: 'border-down-glass bg-down-glass',
      },
    },
    defaultVariants: { variant: 'accent' },
  },
);

const badgeTextVariants = cva('font-sans-semibold text-small', {
  variants: {
    variant: {
      accent: 'text-primary',
      info: 'text-info',
      warn: 'text-warn',
      up: 'text-up',
      down: 'text-down',
      danger: 'text-destructive',
      gain: 'text-up',
      loss: 'text-down',
    },
  },
  defaultVariants: { variant: 'accent' },
});

type BadgeProps = React.ComponentProps<typeof View> &
  React.RefAttributes<View> & { asChild?: boolean } & VariantProps<typeof badgeVariants>;

function Badge({ className, variant, asChild, ...props }: BadgeProps) {
  const Component = asChild ? Slot : View;
  return (
    <TextClassContext.Provider value={badgeTextVariants({ variant })}>
      <Component className={cn(badgeVariants({ variant }), className)} {...props} />
    </TextClassContext.Provider>
  );
}

export { Badge, badgeTextVariants, badgeVariants };
export type { BadgeProps };

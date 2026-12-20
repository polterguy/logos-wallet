import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';
import { Text, type TextProps } from '@/shared/ui/text';

// React Native Reusables' Alert as the Notice of design.md 4: an icon on the tone's soft background.
const alertVariants = cva('relative w-full gap-1 rounded-notice py-3.5 pl-12 pr-3.5', {
  variants: {
    variant: {
      accent: 'bg-accent-soft',
      info: 'bg-info-soft',
      warn: 'bg-warn-soft',
      up: 'bg-up-soft',
      down: 'bg-down-soft',
      danger: 'bg-destructive-soft',
    },
  },
  defaultVariants: { variant: 'accent' },
});
const alertIconVariants = cva('', {
  variants: {
    variant: {
      accent: 'text-primary',
      info: 'text-info',
      warn: 'text-warn',
      up: 'text-up',
      down: 'text-down',
      danger: 'text-destructive',
    },
  },
  defaultVariants: { variant: 'accent' },
});

type AlertProps = React.ComponentProps<typeof View> &
  React.RefAttributes<View> &
  VariantProps<typeof alertVariants> & { icon: LucideIcon; iconClassName?: string };

function Alert({ className, variant, children, icon, iconClassName, ...props }: AlertProps) {
  return (
    // Only a real problem interrupts a screen reader. The other tones are read in their place.
    <View
      role={variant === 'danger' ? 'alert' : undefined}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <View className="absolute left-3.5 top-3.5">
        <Icon as={icon} className={cn(alertIconVariants({ variant }), iconClassName)} />
      </View>
      {children}
    </View>
  );
}

const AlertTitle = (props: TextProps) => <Text variant="strong" {...props} />;
const AlertDescription = (props: TextProps) => <Text variant="sub" tone="ink2" {...props} />;

export { Alert, AlertDescription, AlertTitle };
export type { AlertProps };

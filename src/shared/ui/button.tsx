import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { Pressable, type PressableProps } from '@/shared/ui/pressable';
import { GlassFill } from '@/shared/ui/glass';
import { TextClassContext } from '@/shared/ui/text';
import { useTheme } from '@/shared/ui/theme';

// React Native Reusables' Button in the surfaces of design.md 4. Heights are minimums, so large text can grow it.
const buttonVariants = cva('flex-row items-center justify-center gap-2 rounded-control', {
  variants: {
    variant: {
      default: 'border border-accent-edge bg-accent-fill',
      destructive: 'bg-destructive-soft',
      secondary: 'border border-border',
      ghost: '',
      link: 'justify-start',
    },
    size: { default: 'min-h-control px-4 py-2', sm: 'min-h-small px-3 py-2', icon: 'size-10', inline: '' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

const buttonTextVariants = cva('font-sans-semibold text-button', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      destructive: 'text-destructive',
      secondary: 'text-secondary-foreground',
      ghost: 'text-ink2',
      link: 'text-label text-primary',
    },
  },
  defaultVariants: { variant: 'default' },
});

type ButtonProps = PressableProps & VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, disabled, children, ...props }: ButtonProps) {
  const { colors } = useTheme();
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant })}>
      <Pressable
        accessibilityRole={variant === 'link' ? 'link' : 'button'}
        disabled={disabled}
        className={cn(disabled && 'opacity-50')}
        {...props}
      >
        <View
          className={cn(buttonVariants({ variant, size }), className)}
          style={
            !variant || variant === 'default' ? { boxShadow: `0 8px 22px -10px ${colors.accent}` } : undefined
          }
        >
          {variant === 'secondary' ? <GlassFill variant="control" /> : null}
          {children}
        </View>
      </Pressable>
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };

import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Text as RNText } from 'react-native';
import { cn } from '@/shared/lib/cn';

// React Native Reusables' Text, with the type styles of design.md 2 as its variants.
const textVariants = cva('text-foreground', {
  variants: {
    variant: {
      default: 'font-inter text-body',
      display: 'font-display text-display',
      title: 'font-display text-title',
      'sheet-title': 'font-display text-sheet-title',
      heading: 'font-display text-heading',
      strong: 'font-sans-medium text-body',
      button: 'font-sans-semibold text-button',
      label: 'font-sans-medium text-label text-ink2',
      sub: 'font-inter text-sub text-muted-foreground',
      small: 'font-inter text-small text-muted-foreground',
      chip: 'font-sans-semibold text-small',
      overline: 'font-sans-semibold text-small uppercase tracking-wide text-muted-foreground',
      tab: 'font-sans-semibold text-tab',
      mono: 'font-code text-mono',
      'mono-lg': 'font-code-medium text-mono-lg',
      'mono-sm': 'font-code text-mono-sm text-muted-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

const toneVariants = cva('', {
  variants: {
    tone: {
      default: '',
      ink: 'text-foreground',
      ink2: 'text-ink2',
      ink3: 'text-muted-foreground',
      accent: 'text-primary',
      up: 'text-up',
      down: 'text-down',
      danger: 'text-destructive',
      warn: 'text-warn',
      info: 'text-info',
      'on-accent': 'text-primary-foreground',
    },
    align: { left: '', center: 'text-center', right: 'text-right' },
  },
  defaultVariants: { tone: 'default', align: 'left' },
});

/** Lets a component such as Button set the style of the text inside it. */
const TextClassContext = React.createContext<string | undefined>(undefined);

type TextProps = React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  VariantProps<typeof textVariants> &
  VariantProps<typeof toneVariants> & {
    asChild?: boolean;
    /** Figures of equal width, so columns line up and changing numbers don't jitter. */
    tabular?: boolean;
  };

function Text({
  className,
  asChild = false,
  variant = 'default',
  tone,
  align,
  tabular,
  style,
  ...props
}: TextProps) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  const numbers = tabular ?? (variant === 'display' || variant === 'title');
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, toneVariants({ tone, align }), className)}
      style={numbers ? [{ fontVariant: ['tabular-nums'] }, style] : style}
      {...props}
    />
  );
}

export { Text, TextClassContext, textVariants };
export type { TextProps };

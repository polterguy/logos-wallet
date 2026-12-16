import { cva, type VariantProps } from 'class-variance-authority';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { cn } from '@/shared/lib/cn';

const text = cva('text-ink', {
  variants: {
    variant: {
      display: 'font-display text-display',
      title: 'font-display text-title',
      'sheet-title': 'font-display text-sheet-title',
      heading: 'font-display text-heading',
      body: 'font-inter text-body',
      strong: 'font-sans-medium text-body',
      row: 'font-sans-medium text-body',
      button: 'font-sans-semibold text-button',
      label: 'font-sans-medium text-label text-ink2',
      sub: 'font-inter text-sub text-ink3',
      small: 'font-inter text-small text-ink3',
      chip: 'font-sans-semibold text-small',
      overline: 'font-sans-semibold text-small uppercase tracking-wide text-ink3',
      tab: 'font-sans-semibold text-tab',
      mono: 'font-mono text-mono',
      'mono-lg': 'font-mono-medium text-mono-lg',
      'mono-sm': 'font-mono text-mono-sm text-ink3',
    },
    tone: {
      default: '',
      ink2: 'text-ink2',
      ink3: 'text-ink3',
      accent: 'text-accent',
      up: 'text-up',
      down: 'text-down',
      danger: 'text-danger',
      warn: 'text-warn',
      info: 'text-info',
      'on-accent': 'text-accent-ink',
    },
    align: { left: '', center: 'text-center', right: 'text-right' },
  },
  defaultVariants: { variant: 'body', tone: 'default', align: 'left' },
});

export type TextProps = RNTextProps & VariantProps<typeof text> & { tabular?: boolean };

export function Text({ variant, tone, align, className, tabular, style, ...rest }: TextProps) {
  const numbers = tabular ?? (variant === 'display' || variant === 'title');
  return (
    <RNText
      className={cn(text({ variant, tone, align }), className)}
      style={numbers ? [{ fontVariant: ['tabular-nums'] }, style] : style}
      {...rest}
    />
  );
}

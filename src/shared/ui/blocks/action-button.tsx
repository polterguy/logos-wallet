import { ActivityIndicator, View } from 'react-native';
import { haptic } from '@/shared/lib/haptics';
import { Button, type ButtonProps } from '@/shared/ui/button';
import type { PressableProps } from '@/shared/ui/pressable';
import { Text } from '@/shared/ui/text';
import { useTheme } from '@/shared/ui/theme';
import { AppIcon, type IconColor, type IconName } from './app-icon';
import { Grow } from './grow';

export type ActionButtonProps = Omit<ButtonProps, 'children' | 'variant' | 'size'> & {
  label: string;
  variant?: 'default' | 'secondary' | 'destructive' | 'ghost';
  size?: 'default' | 'sm';
  icon?: IconName;
  /** Shows a spinner and blocks a second tap while the action runs. */
  loading?: boolean;
  /** Share a row with other buttons, wrapping when the text is large. */
  grow?: boolean;
};

const SPINNER = { default: 'accent-ink', secondary: 'ink', destructive: 'danger', ghost: 'ink2' } as const;

/** The library's Button with a label, an icon and a busy state. */
export function ActionButton({
  label,
  variant = 'default',
  size = 'default',
  icon,
  loading,
  grow,
  disabled,
  onPress,
  className,
  ...rest
}: ActionButtonProps) {
  const { colors } = useTheme();
  const off = !!(disabled || loading);
  const button = (
    <View className={className}>
      <Button
        variant={variant}
        size={size}
        accessibilityLabel={label}
        disabled={off}
        onPress={(e) => {
          if (variant === 'default') haptic.tap();
          onPress?.(e);
        }}
        className={grow ? 'px-2' : 'px-4'}
        {...rest}
        accessibilityState={{ busy: !!loading, disabled: off }}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors[SPINNER[variant]]} />
        ) : icon ? (
          <AppIcon name={icon} size={19} />
        ) : null}
        <Text align="center" className="shrink">
          {label}
        </Text>
      </Button>
    </View>
  );
  return grow ? <Grow base={size === 'sm' ? 92 : 102}>{button}</Grow> : button;
}

export function IconButton({
  icon,
  label,
  color = 'ink',
  badge,
  ...rest
}: Omit<PressableProps, 'children'> & { icon: IconName; label: string; color?: IconColor; badge?: number }) {
  return (
    <View>
      <Button
        variant="secondary"
        size="icon"
        accessibilityLabel={badge ? `${label}, ${badge} waiting` : label}
        {...rest}
      >
        <AppIcon name={icon} color={color} />
      </Button>
      {badge ? (
        <View
          pointerEvents="none"
          className="absolute -right-1 -top-1 min-w-4 items-center rounded-full bg-primary px-1"
        >
          <Text variant="tab" tone="on-accent" maxFontSizeMultiplier={1}>
            {badge}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** A text link inside a sentence or beside a heading. */
export const LinkButton = ({ label, ...rest }: Omit<PressableProps, 'children'> & { label: string }) => (
  <Button variant="link" size="inline" accessibilityLabel={label} hitSlop={12} {...rest}>
    <Text>{label}</Text>
  </Button>
);

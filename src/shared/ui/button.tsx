import { ActivityIndicator, View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { haptic } from '@/shared/lib/haptics';
import { Glass } from './glass';
import { Grow } from './grow';
import { Icon, type IconName } from './icon';
import { Pressable, type PressableProps } from './pressable';
import { Text } from './text';
import { useTheme, type ColorToken } from './theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: ButtonVariant;
  size?: 'default' | 'small';
  icon?: IconName;
  /** Shows a spinner and blocks a second tap while the action runs. */
  loading?: boolean;
  /** Share a row with other buttons, wrapping when the text is large. */
  grow?: boolean;
};

const INK: Record<ButtonVariant, ColorToken> = {
  primary: 'accent-ink',
  secondary: 'ink',
  danger: 'danger',
  ghost: 'ink2',
};
const LABEL = { primary: 'on-accent', secondary: 'default', danger: 'danger', ghost: 'ink2' } as const;

export function Button({
  label,
  variant = 'primary',
  size = 'default',
  icon,
  loading,
  grow,
  disabled,
  onPress,
  className,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const ink = INK[variant];
  const content = (
    <View
      className={cn(
        'flex-row items-center justify-center gap-2 py-2',
        size === 'small' ? 'min-h-small' : 'min-h-control',
        grow ? 'px-2' : 'px-4',
      )}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[ink]} />
      ) : icon ? (
        <Icon name={icon} size={19} color={ink} />
      ) : null}
      <Text variant="button" align="center" tone={LABEL[variant]} className="shrink">
        {label}
      </Text>
    </View>
  );
  const button = (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={(e) => {
        if (variant === 'primary') haptic.tap();
        onPress?.(e);
      }}
      className={cn((disabled || loading) && 'opacity-50', className)}
      {...rest}
      accessibilityState={{ busy: !!loading, disabled: !!(disabled || loading) }}
    >
      {variant === 'secondary' ? (
        <Glass variant="control">{content}</Glass>
      ) : (
        <View
          className={cn(
            'rounded-control',
            variant === 'primary' && 'border border-accent-edge bg-accent-fill',
            variant === 'danger' && 'bg-danger-soft',
          )}
          style={variant === 'primary' ? { boxShadow: `0 8px 22px -10px ${colors.accent}` } : undefined}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
  return grow ? <Grow base={size === 'small' ? 92 : 102}>{button}</Grow> : button;
}

export function IconButton({
  icon,
  label,
  color,
  badge,
  ...rest
}: Omit<PressableProps, 'children'> & { icon: IconName; label: string; color?: ColorToken; badge?: number }) {
  return (
    <Pressable accessibilityLabel={badge ? `${label}, ${badge} waiting` : label} {...rest}>
      <Glass variant="control" className="size-10 items-center justify-center">
        <Icon name={icon} color={color} />
      </Glass>
      {badge ? (
        <View className="absolute -right-1 -top-1 min-w-4 items-center rounded-full bg-accent px-1">
          <Text variant="tab" tone="on-accent" maxFontSizeMultiplier={1}>
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A text link inside a sentence or beside a heading. */
export function LinkButton({ label, ...rest }: Omit<PressableProps, 'children'> & { label: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} hitSlop={12} {...rest}>
      <Text variant="label" tone="accent" className="font-sans-semibold">
        {label}
      </Text>
    </Pressable>
  );
}

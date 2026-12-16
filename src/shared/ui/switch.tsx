import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export function Switch({
  value,
  onChange,
  label,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const x = useSharedValue(value ? 18 : 0);
  useEffect(() => x.set(withSpring(value ? 18 : 0, { damping: 18, stiffness: 220 })), [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={() => onChange(!value)}
      className={cn(
        'h-7 w-12 justify-center rounded-full px-0.5',
        value ? 'bg-accent' : 'bg-line',
        disabled && 'opacity-50',
      )}
    >
      <Animated.View style={knob} className="size-6 rounded-full bg-knob" />
    </Pressable>
  );
}

export function SwitchRow({
  title,
  subtitle,
  icon,
  value,
  onChange,
  disabled,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View className="min-h-row flex-row items-center gap-3 px-3.5 py-3">
      {icon ? <Icon name={icon} color="accent" /> : null}
      <View className="shrink grow gap-0.5">
        <Text variant="row">{title}</Text>
        {subtitle ? <Text variant="sub">{subtitle}</Text> : null}
      </View>
      <Switch value={value} onChange={onChange} label={title} disabled={disabled} />
    </View>
  );
}

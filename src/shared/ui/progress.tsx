import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { cn } from '@/shared/lib/cn';
import { useTheme, type ColorToken } from './theme';

/** A ring that fills clockwise from the top: level, vote progress, verification. */
export function Ring({
  value,
  size,
  stroke = 6,
  color = 'accent',
  children,
  label,
}: {
  value: number;
  size: number;
  stroke?: number;
  color?: ColorToken;
  children?: ReactNode;
  label: string;
}) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  const part = Math.min(1, Math.max(0, value));
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }}
    >
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.muted} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors[color]}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${around * part} ${around}`}
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center">{children}</View>
    </View>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const part = Math.min(1, Math.max(0, value));
  return (
    <View
      className="h-2 flex-row overflow-hidden rounded-full bg-muted"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }}
    >
      <View className="rounded-full bg-accent" style={{ flex: part }} />
      <View style={{ flex: 1 - part }} />
    </View>
  );
}

/** One segment per vote that counts. */
export function VoteBar({ yes, total, label }: { yes: number; total: number; label: string }) {
  return (
    <View className="flex-row gap-1" accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: Math.max(total, 1) }, (_, i) => (
        <View key={i} className={cn('h-2 flex-1 rounded-full', i < yes ? 'bg-accent' : 'bg-muted')} />
      ))}
    </View>
  );
}

import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { Glass, type GlassProps } from './glass';
import { Grow } from './grow';
import { Icon, type IconName } from './icon';
import { Pressable } from './pressable';
import { Text } from './text';
import type { ColorToken } from './theme';

export const Card = ({ className, ...rest }: GlassProps) => (
  <Glass variant="card" className={cn('gap-3 p-4', className)} {...rest} />
);

/** A card of rows with a line between them. Empty children leave no line behind. */
export function ListCard({ children, className }: { children: ReactNode; className?: string }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Glass variant="card" className={className}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i ? <View className="h-px bg-line" /> : null}
          {row}
        </Fragment>
      ))}
    </Glass>
  );
}

export type RowProps = {
  title: string;
  subtitle?: string;
  /** Keys and hashes read in mono. */
  mono?: boolean;
  icon?: IconName;
  iconColor?: ColorToken;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

export function Row({
  title,
  subtitle,
  mono,
  icon,
  iconColor = 'ink3',
  left,
  right,
  onPress,
  selected,
  testID,
  accessibilityLabel,
}: RowProps) {
  const body = (
    <View
      className={cn(
        'min-h-row flex-row flex-wrap items-center justify-end gap-3 px-3.5 py-3',
        selected && 'bg-accent-soft',
      )}
    >
      {left ?? (icon ? <Icon name={icon} color={iconColor} /> : null)}
      <View className="min-w-24 shrink grow basis-24 gap-0.5">
        <Text variant="row">{title}</Text>
        {subtitle ? <Text variant={mono ? 'mono-sm' : 'sub'}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chev" size={18} color="ink3" /> : null)}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      scaleTo={0.98}
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
    >
      {body}
    </Pressable>
  );
}

/** A label and its value. The value drops under the label when the text is large. */
export function ValueRow({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <Text variant="sub">{label}</Text>
      <Text variant={mono ? 'mono-lg' : 'body'}>{value}</Text>
    </View>
  );
}

export function CheckLine({ ok, children }: { ok: boolean; children: string }) {
  return (
    <View
      className="flex-row gap-2.5"
      accessible
      accessibilityLabel={`${ok ? 'Passed' : 'Failed'}: ${children}`}
    >
      <View className="pt-0.5">
        <Icon name={ok ? 'check' : 'x'} size={17} color={ok ? 'accent' : 'danger'} strokeWidth={2} />
      </View>
      <Text variant="sub" tone={ok ? 'default' : 'danger'} className={cn('shrink', ok && 'text-ink')}>
        {children}
      </Text>
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2 pt-1">
      <Text variant="heading" accessibilityRole="header" className="text-button">
        {title}
      </Text>
      {right ? <View className="flex-row gap-4">{right}</View> : null}
    </View>
  );
}

export function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Grow base={78}>
      <Glass variant="card" className="grow gap-0.5 px-3 py-2.5">
        <Text variant="small">{label}</Text>
        <Text variant="heading" tabular>
          {value}
        </Text>
        {children}
      </Glass>
    </Grow>
  );
}

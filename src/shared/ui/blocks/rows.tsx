import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { Card, CardHeader, CardTitle } from '@/shared/ui/card';
import { Pressable } from '@/shared/ui/pressable';
import { Separator } from '@/shared/ui/separator';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import { AppIcon, type IconColor, type IconName } from './app-icon';
import { Grow } from './grow';

/** A card of rows with a line between them. Empty children leave no line behind. */
export function ListCard({ children, className }: { children: ReactNode; className?: string }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Card className={cn('gap-0 p-0', className)}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i ? <Separator /> : null}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}

export type RowProps = {
  title: string;
  subtitle?: string;
  /** Keys and hashes read in mono. */
  mono?: boolean;
  icon?: IconName;
  iconColor?: IconColor;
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
      {left ?? (icon ? <AppIcon name={icon} color={iconColor} /> : null)}
      <View className="min-w-24 shrink grow basis-24 gap-0.5">
        <Text variant="strong">{title}</Text>
        {subtitle ? <Text variant={mono ? 'mono-sm' : 'sub'}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <AppIcon name="chev" size={18} color="ink3" /> : null)}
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
      <Text variant={mono ? 'mono-lg' : 'default'}>{value}</Text>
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
        <AppIcon name={ok ? 'check' : 'x'} size={17} color={ok ? 'accent' : 'danger'} strokeWidth={2} />
      </View>
      <Text variant="sub" tone={ok ? 'default' : 'danger'} className={cn('shrink', ok && 'text-ink')}>
        {children}
      </Text>
    </View>
  );
}

export const SectionTitle = ({ title, right }: { title: string; right?: ReactNode }) => (
  <CardHeader className="pt-1">
    <CardTitle className="text-button">{title}</CardTitle>
    {right ? <View className="flex-row gap-4">{right}</View> : null}
  </CardHeader>
);

export function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Grow base={78}>
      <Card className="grow gap-0.5 px-3 py-2.5">
        <Text variant="small">{label}</Text>
        <Text variant="heading" tabular>
          {value}
        </Text>
        {children}
      </Card>
    </Grow>
  );
}

/** A setting that is on or off. */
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
      {icon ? <AppIcon name={icon} color="accent" /> : null}
      <View className="shrink grow gap-0.5">
        <Text variant="strong">{title}</Text>
        {subtitle ? <Text variant="sub">{subtitle}</Text> : null}
      </View>
      <Switch checked={value} onCheckedChange={onChange} accessibilityLabel={title} disabled={disabled} />
    </View>
  );
}

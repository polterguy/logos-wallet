import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { initials as initialsOf, toneFor, type Tone } from '@/shared/lib/format';
import { Glass } from './glass';
import { Icon, type IconName } from './icon';
import { Pressable } from './pressable';
import { Text } from './text';

export type ChipTone = Tone | 'danger';
const SOFT: Record<ChipTone, string> = {
  accent: 'bg-accent-soft',
  info: 'bg-info-soft',
  warn: 'bg-warn-soft',
  up: 'bg-up-soft',
  down: 'bg-down-soft',
  danger: 'bg-danger-soft',
};

export function Chip({ label, tone = 'accent', icon }: { label: string; tone?: ChipTone; icon?: IconName }) {
  return (
    <View
      className={cn(
        'min-h-chip flex-row items-center gap-1 self-start rounded-full px-2.5 py-0.5',
        SOFT[tone],
      )}
    >
      {icon ? <Icon name={icon} size={13} color={tone} strokeWidth={2} /> : null}
      <Text variant="chip" tone={tone} className="shrink">
        {label}
      </Text>
    </View>
  );
}

/** A gain or a loss: always an arrow and a sign, never colour alone. */
export function ChangeChip({ value, text, plain }: { value: number; text: string; plain?: boolean }) {
  const up = value >= 0;
  const label = `${up ? '▲' : '▼'} ${text}`;
  if (plain)
    return (
      <Text variant="chip" tone={up ? 'up' : 'down'} accessibilityLabel={`${up ? 'Up' : 'Down'} ${text}`}>
        {label}
      </Text>
    );
  return (
    <View
      className={cn(
        'min-h-chip items-center justify-center self-start rounded-full border px-2.5 py-0.5',
        up ? 'border-up-glass bg-up-glass' : 'border-down-glass bg-down-glass',
      )}
      accessible
      accessibilityLabel={`${up ? 'Up' : 'Down'} ${text}`}
    >
      <Text variant="chip" tone={up ? 'up' : 'down'}>
        {label}
      </Text>
    </View>
  );
}

export function Avatar({
  name,
  id,
  icon,
  tone,
  size = 'default',
}: {
  name?: string;
  id?: string;
  icon?: IconName;
  tone?: ChipTone;
  size?: 'small' | 'default' | 'large';
}) {
  const t = tone ?? toneFor(id ?? name ?? '');
  // Every key starts with the same letters, so an unnamed one gets a person instead of initials.
  if (!icon && name?.startsWith('MFkwEw')) icon = 'user';
  return (
    <View
      className={cn(
        'shrink-0 items-center justify-center rounded-full',
        SOFT[t],
        size === 'small' ? 'size-8' : size === 'large' ? 'size-14' : 'size-10',
      )}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {icon ? (
        <Icon name={icon} size={size === 'large' ? 26 : 18} color={t} />
      ) : (
        <Text
          variant={size === 'large' ? 'title' : size === 'small' ? 'chip' : 'button'}
          tone={t}
          maxFontSizeMultiplier={1}
        >
          {initialsOf(name ?? '?')}
        </Text>
      )}
    </View>
  );
}

export function Notice({
  tone,
  icon,
  title,
  children,
  action,
}: {
  tone: ChipTone;
  icon: IconName;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <View
      className={cn('flex-row gap-3 rounded-notice p-3.5', SOFT[tone])}
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
    >
      <Icon name={icon} color={tone} />
      <View className="shrink grow gap-1">
        {title ? <Text variant="strong">{title}</Text> : null}
        {typeof children === 'string' ? (
          <Text variant="sub" tone="ink2">
            {children}
          </Text>
        ) : (
          children
        )}
        {action}
      </View>
    </View>
  );
}

type Option<T extends string> = { value: T; label: string };

/** A bar of equal parts: proposal tabs, proposal type. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <View
      className="flex-row rounded-control border border-glass-edge bg-muted p-1"
      accessibilityRole="tablist"
      accessibilityLabel={label}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            className="flex-1"
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
          >
            <View className={cn('min-h-9 items-center justify-center rounded-lg px-1 py-1.5', on && 'bg-bg')}>
              <Text variant="chip" tone={on ? 'default' : 'ink3'} align="center">
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Loose chips (filters) or an even row (chart ranges), the chosen one in solid ink. */
export function ChipPicker<T extends string>({
  options,
  value,
  onChange,
  even,
  label,
}: {
  options: Option<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  even?: boolean;
  label?: string;
}) {
  const chips = options.map((o) => {
    const on = o.value === value;
    const inner = (
      <View
        className={cn(
          'min-h-8 items-center justify-center px-3.5 py-1',
          even ? 'rounded-lg' : 'rounded-full',
          on && 'bg-ink',
        )}
      >
        <Text variant="chip" className={on ? 'text-bg' : even ? 'text-ink3' : 'text-ink2'}>
          {o.label}
        </Text>
      </View>
    );
    return (
      <Pressable
        key={o.value}
        className={even ? 'flex-1' : undefined}
        hitSlop={6}
        accessibilityLabel={o.label}
        accessibilityState={{ selected: on }}
        onPress={() => onChange(o.value)}
      >
        {even || on ? (
          inner
        ) : (
          <Glass variant="control" radius={999}>
            {inner}
          </Glass>
        )}
      </Pressable>
    );
  });
  if (even)
    return (
      <View className="flex-row" accessibilityRole="tablist" accessibilityLabel={label}>
        {chips}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="shrink-0 grow-0"
      contentContainerClassName="gap-2"
      accessibilityLabel={label}
    >
      {chips}
    </ScrollView>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { dateTime, duration, now } from '@/shared/lib/time';
import { ChipPicker } from '@/shared/ui/blocks/pickers';
import { IconButton } from '@/shared/ui/blocks/action-button';
import { AppIcon } from '@/shared/ui/blocks/app-icon';
import { Pressable } from '@/shared/ui/pressable';
import { Text } from '@/shared/ui/text';
import { Control, FormField, useField, type FieldProps } from './form-field';

export type Preset = { seconds: number; label: string };
export const DAY = 86400;
export const PROPOSAL_PRESETS: Preset[] = [1, 3, 7, 14, 30].map((d) => ({
  seconds: d * DAY,
  label: d === 1 ? '1 day' : `${d} days`,
}));
export const LOCK_PRESETS: Preset[] = [2, 4, 6, 12, 24].map((h) => ({
  seconds: h * 3600,
  label: `${h} hours`,
}));

/**
 * A future time as unix seconds. Both protocol uses are "this long from now" with a hard limit, so people pick a
 * length and can nudge it; the field always shows the exact time it lands on.
 */
export function FormDateTime({
  name,
  presets,
  step,
  min,
  max,
  ...field
}: FieldProps & { presets: Preset[]; step: number; min: number; max: number }) {
  const f = useField(name);
  const [open, setOpen] = useState(false);
  const value = typeof f.value === 'number' ? f.value : 0;
  const left = value - now();
  const set = (seconds: number) => f.onChange(now() + Math.min(max, Math.max(min, seconds)));
  const current = presets.find((p) => Math.abs(p.seconds - left) < 90)?.label;
  return (
    <FormField {...field} error={f.error}>
      <Pressable
        accessibilityLabel={`${field.label}: ${dateTime(value)}`}
        accessibilityHint="Opens the choices"
        accessibilityState={{ expanded: open }}
        scaleTo={0.99}
        onPress={() => setOpen(!open)}
        testID={`field-${name}`}
      >
        <Control error={!!f.error} changed={f.changed}>
          <Text className="shrink grow py-2">{`in ${duration(left + 30)} · ${dateTime(value)}`}</Text>
          <AppIcon name="clock" size={18} color="ink3" />
        </Control>
      </Pressable>
      {open ? (
        <View className="flex-row items-center gap-2 pt-1">
          <IconButton icon="minus" label="Earlier" onPress={() => set(left - step)} />
          <View className="shrink grow">
            <ChipPicker
              options={presets.map((p) => ({ value: p.label, label: p.label }))}
              value={current}
              onChange={(l) => set(presets.find((p) => p.label === l)?.seconds ?? left)}
            />
          </View>
          <IconButton icon="plus" label="Later" onPress={() => set(left + step)} />
        </View>
      ) : null}
    </FormField>
  );
}

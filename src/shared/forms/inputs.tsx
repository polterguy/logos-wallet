import { useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { cn } from '@/shared/lib/cn';
import type { Currency } from '@/shared/lib/format';
import { ChipPicker, Segmented } from '@/shared/ui/chip';
import { Icon } from '@/shared/ui/icon';
import { Pressable } from '@/shared/ui/pressable';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import { useTheme } from '@/shared/ui/theme';
import { Control, FormField, useField, type FieldProps } from './form-field';

const asText = (v: unknown) => (typeof v === 'string' ? v : '');

/** The bare text box, themed. */
export function Input({ className, ...rest }: TextInputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      className={cn('min-h-10 shrink grow basis-10 py-2 font-inter text-field text-ink', className)}
      placeholderTextColor={colors.ink3}
      selectionColor={colors.accent}
      autoCorrect={false}
      {...rest}
    />
  );
}

type TextProps = FieldProps &
  Pick<
    TextInputProps,
    'placeholder' | 'autoCapitalize' | 'keyboardType' | 'autoFocus' | 'autoComplete' | 'testID'
  > & { password?: boolean; mono?: boolean; left?: ReactNode; right?: ReactNode };

export function FormInput({
  name,
  password,
  mono,
  left,
  right,
  placeholder,
  autoCapitalize = 'none',
  keyboardType,
  autoFocus,
  autoComplete,
  testID,
  ...field
}: TextProps) {
  const f = useField(name);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <FormField {...field} error={f.error}>
      <Control error={!!f.error} changed={f.changed} focused={focused}>
        {left}
        <Input
          testID={testID ?? `field-${name}`}
          accessibilityLabel={field.label}
          value={asText(f.value)}
          onChangeText={f.onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            f.onBlur();
          }}
          editable={!f.disabled}
          secureTextEntry={password && hidden}
          placeholder={placeholder}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete ?? 'off'}
          keyboardType={keyboardType}
          autoFocus={autoFocus}
          className={mono ? 'font-mono' : undefined}
        />
        {password ? (
          <Pressable
            accessibilityLabel={hidden ? 'Show the passphrase' : 'Hide the passphrase'}
            hitSlop={12}
            onPress={() => setHidden(!hidden)}
          >
            <Icon name={hidden ? 'eye' : 'eye-off'} size={18} color="ink3" />
          </Pressable>
        ) : null}
        {right}
      </Control>
    </FormField>
  );
}

/** Keeps digits, one decimal point, and no more decimals than the currency has. */
export function cleanAmount(text: string, precision: number): string {
  const t = text.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const [whole, ...rest] = t.split('.');
  if (!rest.length || precision === 0) return whole;
  return `${whole}.${rest.join('').slice(0, precision)}`;
}

/**
 * An amount in the currency's own units. The form keeps the typed text; its schema (`amountSchema`) turns it into a
 * smallest-units string with the core's parseAmount.
 */
export function FormAmount({
  name,
  currency,
  big,
  left,
  right,
  ...field
}: FieldProps & { currency: Currency; big?: boolean; left?: ReactNode; right?: ReactNode }) {
  const f = useField(name);
  const [focused, setFocused] = useState(false);
  return (
    <FormField {...field} error={f.error}>
      <Control error={!!f.error} changed={f.changed} focused={focused} className={big ? 'py-2' : undefined}>
        {left}
        <Input
          testID={`field-${name}`}
          accessibilityLabel={`${field.label}, in ${currency.symbol}`}
          value={asText(f.value)}
          onChangeText={(t) => f.onChange(cleanAmount(t, currency.precision))}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            f.onBlur();
          }}
          editable={!f.disabled}
          keyboardType={currency.precision ? 'decimal-pad' : 'number-pad'}
          placeholder={currency.precision ? `0.${'0'.repeat(currency.precision)}` : '0'}
          className={big ? 'font-display text-amount' : undefined}
          style={{ fontVariant: ['tabular-nums'] }}
        />
        {right ?? (
          <Text tone="ink3" variant={big ? 'heading' : 'body'} className="font-inter">
            {currency.symbol}
          </Text>
        )}
      </Control>
    </FormField>
  );
}

export function FormTextarea({
  name,
  max,
  placeholder,
  ...field
}: FieldProps & { max: number; placeholder?: string }) {
  const f = useField(name);
  const [focused, setFocused] = useState(false);
  const value = asText(f.value);
  return (
    <FormField {...field} error={f.error} counter={`${value.length} / ${max}`}>
      <Control error={!!f.error} changed={f.changed} focused={focused} className="items-start">
        <Input
          testID={`field-${name}`}
          accessibilityLabel={field.label}
          value={value}
          onChangeText={f.onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            f.onBlur();
          }}
          editable={!f.disabled}
          multiline
          maxLength={max}
          autoCapitalize="sentences"
          autoCorrect
          placeholder={placeholder}
          className="min-h-20"
          textAlignVertical="top"
        />
      </Control>
    </FormField>
  );
}

type Options = { options: { value: string; label: string }[] };
export function FormSegmented({ name, options, ...field }: FieldProps & Options) {
  const f = useField(name);
  return (
    <FormField {...field} error={f.error}>
      <Segmented options={options} value={asText(f.value)} onChange={f.onChange} label={field.label} />
    </FormField>
  );
}
export function FormSelect({ name, options, ...field }: FieldProps & Options) {
  const f = useField(name);
  return (
    <FormField {...field} error={f.error}>
      <ChipPicker options={options} value={asText(f.value)} onChange={f.onChange} label={field.label} />
    </FormField>
  );
}

export function FormSwitch({ name, label, helper }: Pick<FieldProps, 'name' | 'label' | 'helper'>) {
  const f = useField(name);
  return (
    <View className="flex-row items-center gap-3">
      <View className="shrink grow gap-0.5">
        <Text variant="row">{label}</Text>
        {helper ? <Text variant="sub">{helper}</Text> : null}
      </View>
      <Switch value={f.value === true} onChange={f.onChange} label={label} disabled={f.disabled} />
    </View>
  );
}

export function FormCheckbox({ name, label }: Pick<FieldProps, 'name' | 'label'>) {
  const f = useField(name);
  const on = f.value === true;
  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: on }}
        onPress={() => f.onChange(!on)}
        testID={`field-${name}`}
      >
        <View className="min-h-touch flex-row items-center gap-3">
          <View
            className={cn(
              'size-6 items-center justify-center rounded-md border',
              on ? 'border-accent bg-accent' : 'border-ink3',
            )}
          >
            {on ? <Icon name="check" size={16} color="accent-ink" strokeWidth={2.5} /> : null}
          </View>
          <Text variant="sub" className="shrink text-ink">
            {label}
          </Text>
        </View>
      </Pressable>
      {f.error ? (
        <Text variant="small" tone="danger">
          {f.error}
        </Text>
      ) : null}
    </View>
  );
}

import type { ReactNode } from 'react';
import { useController, useFormContext, type FieldValues } from 'react-hook-form';
import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { AppIcon } from '@/shared/ui/blocks/app-icon';
import { Glass } from '@/shared/ui/glass';
import { Label } from '@/shared/ui/label';
import { Text } from '@/shared/ui/text';

export type FieldProps = {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  /** Advice that never blocks. */ warning?: string;
  helper?: string;
};
export type FieldState = {
  value: unknown;
  onChange: (v: unknown) => void;
  onBlur: () => void;
  error?: string;
  changed: boolean;
  disabled: boolean;
};

/** Reads one field by name from the surrounding FormProvider. */
export function useField(name: string): FieldState {
  const { control } = useFormContext<FieldValues>();
  const { field, fieldState, formState } = useController({ name, control });
  return {
    value: field.value as unknown,
    onChange: field.onChange,
    onBlur: field.onBlur,
    error: fieldState.error?.message,
    changed: fieldState.isDirty,
    disabled: formState.isSubmitting,
  };
}

/** Label, hint, control, then one line: an error, else a warning, else helper text. */
export function FormField({
  label,
  required,
  hint,
  warning,
  helper,
  error,
  counter,
  children,
}: Omit<FieldProps, 'name'> & { error?: string; counter?: string; children: ReactNode }) {
  const tone = error ? 'danger' : warning ? 'warn' : 'ink3';
  const line = error ?? warning ?? helper;
  return (
    <View className="gap-1.5">
      <Label>
        {label}
        {required ? <Text className="text-muted-foreground"> *</Text> : null}
      </Label>
      {hint ? <Text variant="small">{hint}</Text> : null}
      {children}
      {line || counter ? (
        <View className="flex-row gap-1.5" accessibilityLiveRegion="polite">
          {error || warning ? (
            <View className="pt-0.5">
              <AppIcon name="alert" size={14} color={error ? 'danger' : 'warn'} />
            </View>
          ) : null}
          <Text variant="small" tone={tone} className="shrink grow">
            {line ?? ''}
          </Text>
          {counter ? <Text variant="small">{counter}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The glass box every control sits in. Error, then changed (amber), then focus decide its border. */
export function Control({
  error,
  changed,
  focused,
  className,
  children,
}: {
  error?: boolean;
  changed?: boolean;
  focused?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Glass
      variant="control"
      className={cn(
        'min-h-control flex-row items-center gap-2 px-3.5',
        focused && 'border-accent',
        changed && 'border-warn',
        error && 'border-danger',
        className,
      )}
    >
      {children}
    </Glass>
  );
}

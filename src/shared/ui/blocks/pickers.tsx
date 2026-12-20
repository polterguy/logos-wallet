import { ScrollView } from 'react-native';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Text } from '@/shared/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/shared/ui/toggle-group';

type Option<T extends string> = { value: T; label: string };
type PickerProps<T extends string> = {
  options: Option<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  label?: string;
};

/** A bar of equal parts: proposal tabs, proposal type. */
export const TabPicker = <T extends string>({ options, value, onChange, label }: PickerProps<T>) => (
  <Tabs value={value ?? ''} onValueChange={(v) => onChange(v as T)}>
    <TabsList accessibilityLabel={label}>
      {options.map((o) => (
        <TabsTrigger key={o.value} value={o.value} accessibilityLabel={o.label}>
          <Text>{o.label}</Text>
        </TabsTrigger>
      ))}
    </TabsList>
  </Tabs>
);

/** Loose chips (filters) or an even row (chart ranges), the chosen one in solid ink. One is always chosen. */
export function ChipPicker<T extends string>({
  options,
  value,
  onChange,
  even,
  label,
}: PickerProps<T> & { even?: boolean }) {
  const group = (
    <ToggleGroup
      type="single"
      variant={even ? 'default' : 'outline'}
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      accessibilityLabel={label}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} accessibilityLabel={o.label}>
          <Text>{o.label}</Text>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
  if (even) return group;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="shrink-0 grow-0">
      {group}
    </ScrollView>
  );
}

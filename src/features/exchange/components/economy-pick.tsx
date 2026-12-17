import { useState } from 'react';
import { View } from 'react-native';
import type { EconomyRow } from '@/shared/db/economies';
import { NameAvatar, AppIcon, ListCard, Pressable, Row, Sheet, Text } from '@/shared/ui';

/** The currency at the right of an amount field, which opens a list of the others. */
export function EconomyPick({
  value,
  options,
  onChange,
  title,
}: {
  value: EconomyRow;
  options: EconomyRow[];
  onChange: (e: EconomyRow) => void;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityLabel={`${value.symbol}. ${title}`} hitSlop={10} onPress={() => setOpen(true)}>
        <View className="flex-row items-center gap-1">
          <Text variant="strong" tone="ink2">
            {value.symbol}
          </Text>
          <AppIcon name="down" size={16} color="ink2" />
        </View>
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <ListCard>
          {options.map((e) => (
            <Row
              key={e.id}
              left={<NameAvatar name={e.name} id={e.id} />}
              title={e.name}
              subtitle={e.symbol}
              right={e.id === value.id ? <AppIcon name="check" size={18} color="accent" /> : undefined}
              onPress={() => {
                onChange(e);
                setOpen(false);
              }}
            />
          ))}
        </ListCard>
      </Sheet>
    </>
  );
}

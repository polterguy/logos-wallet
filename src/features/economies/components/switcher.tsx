import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useCurrentEconomy, useEconomies } from '@/shared/db/hooks';
import { useEconomyStore } from '@/shared/stores/economy';
import { NameAvatar, ActionButton, Glass, AppIcon, ListCard, Pressable, Sheet, Text } from '@/shared/ui';
import { EconomyRow } from './economy-row';

/** The economy switcher at the top of Wallet, Govern and Ledger. */
export function EconomySwitcher() {
  const economies = useEconomies().data ?? [];
  const current = useCurrentEconomy();
  const select = useEconomyStore((s) => s.select);
  const [open, setOpen] = useState(false);
  if (!current) return null;
  return (
    <>
      <Pressable
        className="max-w-full self-start"
        accessibilityLabel={`${current.name}. Switch economy`}
        onPress={() => setOpen(true)}
        testID="economy-switcher"
      >
        <Glass
          variant="control"
          radius={999}
          className="min-h-10 flex-row items-center gap-2 py-1 pl-1.5 pr-3"
        >
          <NameAvatar name={current.name} id={current.id} size="sm" />
          <Text variant="strong" className="shrink">
            {current.name}
          </Text>
          <View className={`size-1.5 rounded-full ${current.status === 'ok' ? 'bg-accent' : 'bg-danger'}`} />
          <AppIcon name="down" size={16} />
        </Glass>
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title="Switch economy">
        <ListCard>
          {economies.map((e) => (
            <EconomyRow
              key={e.id}
              economy={e}
              selected={e.id === current.id}
              onPress={() => {
                select(e.id);
                setOpen(false);
              }}
            />
          ))}
        </ListCard>
        <ActionButton
          label="Add an economy"
          icon="plus"
          variant="secondary"
          onPress={() => {
            setOpen(false);
            router.push('/economies/add');
          }}
        />
      </Sheet>
    </>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import type { EconomyRow } from '@/shared/db/economies';
import { useToast } from '@/shared/stores/toast';
import { leaveEconomy } from '@/shared/sync';
import { ActionButton, ListCard, Row, Sheet, Text } from '@/shared/ui';

/** Takes an economy off this phone, also one that failed a check or that this app can't read. */
export function RemoveEconomy({ economy }: { economy: Pick<EconomyRow, 'id' | 'name'> }) {
  const [open, setOpen] = useState(false);
  const toast = useToast((s) => s.show);
  const remove = () => {
    try {
      leaveEconomy(economy.id);
    } catch (e) {
      setOpen(false);
      return toast(e instanceof Error ? e.message : String(e), 'err');
    }
    setOpen(false);
    toast(`Removed ${economy.name} from this phone`, 'ok');
    router.dismissTo('/economies');
  };
  return (
    <>
      <ListCard>
        <Row icon="trash" title="Remove from this phone" onPress={() => setOpen(true)} />
      </ListCard>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Remove ${economy.name}?`}>
        <Text variant="sub">
          The app forgets this ledger and stops following it. Your key stays, so adding the economy again
          brings your wallet back.
        </Text>
        <ActionButton label="Remove" variant="destructive" onPress={remove} />
        <ActionButton label="Keep it" variant="secondary" onPress={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

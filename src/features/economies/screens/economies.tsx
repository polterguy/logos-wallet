import { router } from 'expo-router';
import { useEconomies } from '@/shared/db/hooks';
import { hostOf } from '@/shared/lib/format';
import { syncAll } from '@/shared/sync';
import { ActionButton, EmptyState, IconButton, ListCard, Notice, Screen } from '@/shared/ui';
import { EconomyRow, movedAway } from '../components/economy-row';

export function EconomiesScreen() {
  const economies = useEconomies().data ?? [];
  const moved = economies.filter(movedAway);
  const add = () => router.push('/economies/add');
  return (
    <Screen
      title="Your economies"
      back
      width="list"
      right={<IconButton icon="plus" label="Add economy" onPress={add} />}
      onRefresh={syncAll}
    >
      {economies.length ? (
        <ListCard>
          {economies.map((e) => (
            <EconomyRow key={e.id} economy={e} onPress={() => router.push(`/economies/${e.id}`)} />
          ))}
        </ListCard>
      ) : (
        <EmptyState icon="server" title="No economies yet">
          Scan an economy’s QR code, or enter its id and server.
        </EmptyState>
      )}
      {moved.map((e) => (
        <Notice
          key={e.id}
          tone="warn"
          icon="server"
        >{`${e.name} moved to ${hostOf(e.home)}, approved by its elders. The app writes only to its new home.`}</Notice>
      ))}
      <ActionButton label="Add an economy" icon="plus" variant="secondary" onPress={add} />
    </Screen>
  );
}

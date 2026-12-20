import type { ErrorBoundaryProps } from 'expo-router';
import { useEconomies } from '@/shared/db/hooks';
import { useToast } from '@/shared/stores/toast';
import { leaveEconomy } from '@/shared/sync';
import { ActionButton, ListCard, Notice, Row, Screen, Text } from '@/shared/ui';

/**
 * What a screen shows instead when it throws. It reads nothing an economy's data could break, only names and status, so
 * an economy that crashes every screen can still be removed from here.
 */
export function RecoveryScreen({ error, retry }: ErrorBoundaryProps) {
  const economies = useEconomies().data ?? [];
  const toast = useToast((s) => s.show);
  const remove = (id: string, name: string) => {
    try {
      leaveEconomy(id);
      toast(`Removed ${name} from this phone`, 'ok');
      void retry();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'err');
    }
  };
  return (
    <Screen title="This screen can’t be shown">
      <Notice tone="danger" icon="alert" title="Something here broke">
        {error.message}
      </Notice>
      <ActionButton label="Try again" onPress={() => void retry()} />
      {economies.length ? (
        <>
          <Text variant="sub">
            If it keeps happening, an economy may hold data this app can’t show. Removing it keeps your key,
            so you can add it again later.
          </Text>
          <ListCard>
            {economies.map((e) => (
              <Row
                key={e.id}
                title={e.name}
                subtitle={e.status === 'ok' ? e.symbol : e.status}
                right={
                  <ActionButton
                    size="sm"
                    variant="destructive"
                    label="Remove"
                    onPress={() => remove(e.id, e.name)}
                  />
                }
              />
            ))}
          </ListCard>
        </>
      ) : null}
    </Screen>
  );
}

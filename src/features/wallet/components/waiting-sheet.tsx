import { router } from 'expo-router';
import { useCurrentEconomy, useTrades } from '@/shared/db/hooks';
import { backupState, hasMainKey } from '@/shared/keys';
import { getSetting } from '@/shared/db/settings';
import { useEconomyStore } from '@/shared/stores/economy';
import { plural } from '@/shared/lib/format';
import { ListCard, Row, Sheet, Text, type IconName } from '@/shared/ui';
import { useWaiting } from '../queries/wallet';

type Waiting = { key: string; icon: IconName; title: string; subtitle: string; go: () => void };
const wants = (kind: string) => getSetting(`notify:${kind}`) !== 'off';

/** Everything that needs the person, gathered from their ledgers and trades. */
export function useWaitingItems(): Waiting[] {
  const votes = useWaiting();
  const trades = useTrades();
  const current = useCurrentEconomy();
  const select = useEconomyStore((s) => s.select);
  const items: Waiting[] = [];
  const backup = backupState();
  if (hasMainKey() && (!backup.savedAt || backup.stale))
    items.push({
      key: 'backup',
      icon: 'shield',
      title: backup.savedAt ? 'Save your backup again' : 'Back up your key',
      subtitle: backup.savedAt
        ? 'A key or an open trade was added since'
        : 'Without one, a lost phone is lost money',
      go: () => router.push('/settings/keys'),
    });
  if (wants('claims'))
    for (const t of trades.filter((x) => x.status === 'claimable'))
      items.push({
        key: t.hashlock,
        icon: 'swap',
        title: 'A trade is ready to claim',
        subtitle: 'Claim before its lock expires',
        go: () => router.push(`/exchange/trade/${t.hashlock}`),
      });
  if (wants('votes'))
    for (const v of votes)
      items.push({
        key: v.economy.id,
        icon: 'gov',
        title: `${plural(v.votes, 'proposal')} in ${v.economy.name}`,
        subtitle: 'Waiting for your vote',
        go: () => (select(v.economy.id), router.push('/govern')),
      });
  if (wants('warnings') && current?.status === 'alert')
    items.push({
      key: 'alert',
      icon: 'alert',
      title: `${current.name}'s ledger failed a check`,
      subtitle: 'See what differs',
      go: () => router.push('/ledger/verify'),
    });
  return items;
}

export function WaitingSheet({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: Waiting[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Waiting for you">
      {items.length ? (
        <ListCard>
          {items.map((i) => (
            <Row
              key={i.key}
              icon={i.icon}
              iconColor="accent"
              title={i.title}
              subtitle={i.subtitle}
              onPress={() => {
                onClose();
                i.go();
              }}
            />
          ))}
        </ListCard>
      ) : (
        <Text variant="sub">Nothing right now. Votes, trades to claim and ledger warnings show up here.</Text>
      )}
    </Sheet>
  );
}

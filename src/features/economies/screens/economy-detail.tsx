import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatAmount } from '@/core';
import { useEconomies, useEntries } from '@/shared/db/hooks';
import { hostOf, plural } from '@/shared/lib/format';
import { economyLink } from '@/shared/lib/links';
import { now } from '@/shared/lib/time';
import { useEconomyStore } from '@/shared/stores/economy';
import { useToast } from '@/shared/stores/toast';
import { syncEconomy, useFollow, useMyWallet, useVerifiedState } from '@/shared/sync';
import {
  ActionButton,
  Card,
  ChangeBadge,
  StatusBadge,
  ConnectionBanner,
  EmptyState,
  IconButton,
  ListCard,
  Notice,
  Qr,
  Row,
  Screen,
  Sheet,
  Stat,
  Text,
} from '@/shared/ui';
import { BarChart, LineChart } from '@/shared/ui/blocks/charts';
import { supplySteps, transfersPerDay } from '../lib/charts';
import { RegisterButton } from '../components/register-button';
import { RemoveEconomy } from '../components/remove-economy';
import { useLatestCheckpoint, useStats } from '../queries/economies';

export function EconomyDetailScreen({ id }: { id: string }) {
  const economy = useEconomies().data?.find((e) => e.id === id);
  const state = useVerifiedState(id);
  const mine = useMyWallet(id);
  const entries = useEntries(id).data;
  const stats = useStats(economy).data;
  const checkpoint = useLatestCheckpoint(economy).data;
  const follow = useFollow(economy);
  const toast = useToast((s) => s.show);
  const select = useEconomyStore((s) => s.select);
  const [sharing, setSharing] = useState(false);
  const supply = useMemo(
    () => supplySteps(entries ?? [], economy?.precision ?? 0),
    [entries, economy?.precision],
  );
  const perDay = useMemo(() => transfersPerDay(entries ?? [], now()), [entries]);

  if (!economy || !state)
    return (
      <Screen title="Economy" back>
        <EmptyState icon="server" title="That economy isn’t on this phone" />
      </Screen>
    );
  const link = economyLink(economy.id, economy.home);
  const open = (to: string) => {
    select(id);
    router.push(to as '/wallet');
  };
  const migrations = Number(state.epoch) - 1;
  return (
    <Screen
      title={economy.name}
      subtitle={`${economy.symbol} · ${plural(state.wallets.size, 'wallet')} · ${plural(state.elders.size, 'elder')}`}
      back
      right={<IconButton icon="qr" label="Share as QR code" onPress={() => setSharing(true)} />}
      banner={
        <ConnectionBanner
          verifiedAt={economy.verified_at}
          unreachable={follow.unreachable ? hostOf(economy.home) : undefined}
          onRetry={() => void follow.refresh()}
        />
      }
      onRefresh={() => syncEconomy(id).catch(() => undefined)}
      footer={
        mine.registered ? (
          <ActionButton label="Open this wallet" variant="secondary" onPress={() => open('/wallet')} />
        ) : economy.status === 'ok' ? (
          <RegisterButton economy={economy} />
        ) : undefined
      }
    >
      {economy.status === 'alert' ? (
        <Notice
          tone="danger"
          icon="alert"
          title="This ledger failed a check"
          action={
            <ActionButton
              size="sm"
              variant="secondary"
              label="See what differs"
              onPress={() => open('/ledger/verify')}
            />
          }
        >
          The app stopped and sends nothing here.
        </Notice>
      ) : null}
      {economy.status === 'unsupported' ? (
        <Notice tone="warn" icon="alert" title="Update the app">
          This ledger holds an entry type this version doesn’t know, so the app won’t guess.
        </Notice>
      ) : null}
      <Card>
        <View className="flex-row flex-wrap items-start justify-between gap-2">
          <View>
            <Text variant="sub">Supply</Text>
            <Text variant="title">{formatAmount(state.supply, economy.precision)}</Text>
          </View>
          {supply.mints.length ? (
            <ChangeBadge
              value={1}
              text={`+${formatAmount(supply.minted, economy.precision)} · ${plural(supply.mints.length, 'mint')}`}
            />
          ) : (
            <StatusBadge label="No mints yet" />
          )}
        </View>
        <LineChart
          points={supply.points}
          step
          dots={supply.mints}
          label={`Supply is ${formatAmount(state.supply, economy.precision)} after ${plural(supply.mints.length, 'mint')}`}
        />
        <Text variant="small">
          {supply.mints.length
            ? '○ Mint approved by the elders'
            : 'The supply changes only when most elders approve a mint.'}
        </Text>
      </Card>
      <Card>
        <Text variant="sub">Transfers per day</Text>
        <View className="flex-row items-baseline gap-2">
          <Text variant="title">{stats?.transfers_30d ?? '—'}</Text>
          <Text variant="sub">in 30 days</Text>
        </View>
        <BarChart values={perDay} label={`${stats?.transfers_30d ?? 'Unknown'} transfers in 30 days`} />
      </Card>
      <View className="flex-row flex-wrap gap-2.5">
        <Stat label="Active wallets" value={stats?.active_wallets_30d ?? '—'} />
        <Stat label="In trades" value={stats ? formatAmount(stats.locked_amount, economy.precision) : '—'} />
        <Stat label="Checkpoint" value={checkpoint ? `#${checkpoint.sequence}` : 'None'} />
      </View>
      <ListCard>
        <Row
          icon="server"
          iconColor="accent"
          title={hostOf(economy.home)}
          subtitle={`${migrations ? `Home after ${plural(migrations, 'move')}` : 'Home since genesis'} · epoch ${state.epoch}${follow.unreachable ? ' · not answering' : ''}`}
          right={<StatusBadge label="Home" />}
          onPress={() =>
            void Clipboard.setStringAsync(economy.home).then(() => toast('Server address copied', 'info'))
          }
        />
        <Row
          icon="users"
          title="Elders"
          subtitle={plural(state.elders.size, 'elder')}
          onPress={() => open('/govern/elders')}
        />
        <Row
          icon="book"
          title="Ledger"
          subtitle={`${plural(Number(economy.head_seq) + 1, 'entry', 'entries')} verified on this phone`}
          onPress={() => open('/ledger')}
        />
      </ListCard>
      <RemoveEconomy economy={economy} />
      <Sheet open={sharing} onClose={() => setSharing(false)} title={`Invite someone to ${economy.name}`}>
        <Qr value={link} label={`QR code for ${economy.name}`} />
        <Text variant="sub" align="center">
          It holds the economy’s id and server. Their phone checks both.
        </Text>
        <ActionButton
          icon="copy"
          label="Copy the link"
          variant="secondary"
          onPress={() => void Clipboard.setStringAsync(link).then(() => toast('Economy link copied', 'info'))}
        />
      </Sheet>
    </Screen>
  );
}

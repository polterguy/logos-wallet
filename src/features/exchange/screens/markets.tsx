import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useEconomies, useTrades } from '@/shared/db/hooks';
import { isOpen } from '@/shared/db/trades';
import { formatRate, plural, signedPercent } from '@/shared/lib/format';
import { now } from '@/shared/lib/time';
import { displayRate, syncAll, usePairs, verifiedState, walletIn, type PairSummary } from '@/shared/sync';
import {
  Avatar,
  Button,
  Card,
  ChangeChip,
  ChipPicker,
  EmptyState,
  IconButton,
  ListCard,
  Row,
  Screen,
  SkeletonRows,
  Stat,
  Text,
} from '@/shared/ui';
import { Sparkline } from '@/shared/ui/charts';

type Tab = 'yours' | 'all' | 'movers';
const TABS: { value: Tab; label: string }[] = [
  { value: 'yours', label: 'Your pairs' },
  { value: 'all', label: 'All' },
  { value: 'movers', label: 'Movers' },
];
const NOTE: Record<Tab, string> = {
  yours: 'Pairs between economies your wallet is in.',
  all: 'Every pair of economies on this phone.',
  movers: 'Biggest moves in the median rate over 7 days.',
};

export const pairPath = (p: PairSummary) => `/exchange/pair/${p.a.id}-${p.b.id}`;

export function MarketsScreen({
  onOpen,
  embedded,
}: {
  /** On wide screens a pair opens beside the list. */ onOpen?: (p: PairSummary) => void;
  embedded?: boolean;
}) {
  const [tab, setTab] = useState<Tab>('yours');
  const { pairs, isLoading } = usePairs();
  const economies = useEconomies().data ?? [];
  const open = useTrades().filter(isOpen).length;
  const week = now() - 7 * 86400;
  const recent = pairs.flatMap((p) => p.trades.filter((t) => t.time > week));
  const yours = (p: PairSummary) =>
    walletIn(verifiedState(p.a.id)).registered && walletIn(verifiedState(p.b.id)).registered;
  const shown =
    tab === 'yours'
      ? pairs.filter(yours)
      : tab === 'all'
        ? pairs
        : pairs
            .filter((p) => p.change !== undefined)
            .sort((x, y) => Math.abs(y.change ?? 0) - Math.abs(x.change ?? 0));
  return (
    <Screen
      title="Markets"
      width="list"
      onRefresh={syncAll}
      right={
        embedded ? undefined : (
          <>
            <IconButton
              icon="clock"
              label="Your trades"
              badge={open}
              onPress={() => router.push('/exchange/trades')}
            />
            <IconButton icon="plus" label="New deal" onPress={() => router.push('/exchange/deal/new')} />
          </>
        )
      }
    >
      {economies.length < 2 ? (
        <EmptyState
          icon="swap"
          title="Trading needs two economies"
          action={<Button label="Add an economy" icon="plus" onPress={() => router.push('/economies/add')} />}
        >
          Join a second economy and you can swap one currency for the other, with no exchange in the middle.
        </EmptyState>
      ) : (
        <>
          <View className="flex-row flex-wrap gap-2.5">
            <Stat label="Trades, 7 days" value={String(recent.length)} />
            <Stat label="Pairs" value={String(pairs.filter((p) => p.trades.length).length)}>
              <Text variant="small">{plural(economies.length, 'economy', 'economies')}</Text>
            </Stat>
            <Stat
              label="Wallets"
              value={String(new Set(pairs.flatMap((p) => p.trades.flatMap((t) => t.wallets))).size)}
            />
          </View>
          <ChipPicker label="Pairs" options={TABS} value={tab} onChange={setTab} />
          {isLoading ? (
            <Card>
              <SkeletonRows />
            </Card>
          ) : shown.length ? (
            <ListCard>
              {shown.map((p) => (
                <PairRow
                  key={p.a.id + p.b.id}
                  pair={p}
                  onPress={() => (onOpen ? onOpen(p) : router.push(pairPath(p) as '/exchange'))}
                />
              ))}
            </ListCard>
          ) : (
            <EmptyState
              icon="swap"
              title={tab === 'yours' ? 'None of your economies pair up yet' : 'No moves to show yet'}
            >
              {tab === 'yours'
                ? 'Register your wallet in two economies to trade between them.'
                : 'A change needs trades in the last week and before it.'}
            </EmptyState>
          )}
          <Text variant="small">{NOTE[tab]}</Text>
          <Text variant="small">
            Rates are medians of completed trades that both sides signed, read from both economies’ ledgers.
          </Text>
        </>
      )}
    </Screen>
  );
}

function PairRow({ pair: p, onPress }: { pair: PairSummary; onPress: () => void }) {
  const points = p.trades.map((t, i) => ({ x: i, y: displayRate(Number(t.get) / Number(t.give), p.a, p.b) }));
  return (
    <Row
      testID={`pair-${p.a.symbol}-${p.b.symbol}`}
      onPress={onPress}
      accessibilityLabel={`${p.a.symbol} for ${p.b.symbol}. ${p.rate ? `1 ${p.a.symbol} is ${formatRate(p.rate)} ${p.b.symbol}` : 'No trades yet'}, from ${plural(p.trades.length, 'trade')} by ${plural(p.wallets, 'wallet')}`}
      left={
        <View className="flex-row">
          <Avatar name={p.a.name} id={p.a.id} size="small" />
          <View className="-ml-2.5 mt-2.5">
            <Avatar name={p.b.name} id={p.b.id} size="small" />
          </View>
        </View>
      }
      title={`${p.a.symbol} / ${p.b.symbol}`}
      subtitle={
        p.trades.length
          ? `${plural(p.trades.length, 'trade')} · ${plural(p.wallets, 'wallet')}`
          : 'No trades yet'
      }
      right={
        <View className="flex-row items-center gap-3">
          {points.length > 1 ? <Sparkline points={points} /> : null}
          <View className="items-end gap-1">
            <Text variant="mono-lg">{p.rate ? formatRate(p.rate) : '—'}</Text>
            {p.change === undefined ? null : <ChangeChip value={p.change} text={signedPercent(p.change)} />}
          </View>
        </View>
      }
    />
  );
}

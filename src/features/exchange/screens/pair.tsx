import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatRate, plural } from '@/shared/lib/format';
import { now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { syncAll, usePairs } from '@/shared/sync';
import {
  BigAmount,
  ActionButton,
  Card,
  ChangeBadge,
  ChipPicker,
  EmptyState,
  IconButton,
  Screen,
  SkeletonRows,
  Stat,
  Text,
} from '@/shared/ui';
import { CandleChart } from '@/shared/ui/blocks/charts';
import { dailyCandles, inRange, RANGES, type Range } from '../lib/candles';
import { isWatched, toggleWatched } from '../queries/exchange';

export function PairScreen({ a, b, embedded }: { a: string; b: string; embedded?: boolean }) {
  const { pairs, isLoading } = usePairs();
  const pair = pairs.find((p) => (p.a.id === a && p.b.id === b) || (p.a.id === b && p.b.id === a));
  const [range, setRange] = useState<Range>('1M');
  const key = [a, b].sort().join('-');
  const [watching, setWatching] = useState(() => isWatched(key));
  const toast = useToast((s) => s.show);
  const trades = useMemo(() => (pair ? inRange(pair.trades, range, now()) : []), [pair, range]);
  const candles = useMemo(() => (pair ? dailyCandles(pair, trades) : []), [pair, trades]);
  if (!pair)
    return (
      <Screen title="Pair" back={!embedded}>
        {isLoading ? (
          <SkeletonRows />
        ) : (
          <EmptyState icon="swap" title="Add both economies to see this pair" />
        )}
      </Screen>
    );
  const name = `${pair.a.symbol} / ${pair.b.symbol}`;
  const lows = candles.map((c) => c.low);
  const highs = candles.map((c) => c.high);
  const deal = (give: string, get: string) => router.push(`/exchange/deal/new?give=${give}&get=${get}`);
  return (
    <Screen
      title={name}
      subtitle={`${pair.a.name} ⇄ ${pair.b.name}`}
      back={!embedded}
      width="list"
      onRefresh={syncAll}
      right={
        <IconButton
          icon="eye"
          label="Watch"
          color={watching ? 'accent' : 'ink'}
          accessibilityState={{ selected: watching }}
          onPress={() => {
            const on = toggleWatched(key);
            setWatching(on);
            toast(on ? `Watching ${name}` : `Stopped watching ${name}`, on ? 'ok' : 'info');
          }}
        />
      }
      footer={
        <View className="flex-row flex-wrap gap-2.5">
          <ActionButton
            grow
            variant="secondary"
            label={`Sell ${pair.b.symbol}`}
            onPress={() => deal(pair.b.id, pair.a.id)}
          />
          <ActionButton
            grow
            icon="swap"
            label={`Buy ${pair.b.symbol}`}
            onPress={() => deal(pair.a.id, pair.b.id)}
          />
        </View>
      }
    >
      <View className="gap-1">
        <BigAmount
          align="left"
          value={pair.rate ? formatRate(pair.rate) : '—'}
          symbol={`${pair.b.symbol} per ${pair.a.symbol}`}
        />
        <View className="flex-row flex-wrap items-center gap-3">
          {pair.change !== undefined && pair.rate ? (
            <ChangeBadge
              value={pair.change}
              text={`${formatRate(Math.abs(pair.rate - pair.rate / (1 + pair.change)))} (${Math.abs(pair.change * 100).toFixed(1)}%)`}
            />
          ) : null}
          <Text variant="small">{`${pair.change !== undefined ? '7 days · ' : ''}median from ${plural(pair.trades.length, 'trade')} · ${plural(pair.wallets, 'wallet')}`}</Text>
        </View>
      </View>
      <Card className="px-2 py-3">
        {candles.length ? (
          <CandleChart
            candles={candles}
            label={`${name}: between ${formatRate(Math.min(...lows))} and ${formatRate(Math.max(...highs))} from ${plural(trades.length, 'trade')}`}
          />
        ) : (
          <EmptyState icon="swap" title="No trades in this time">
            {pair.trades.length ? 'Pick a longer range.' : 'Make the first deal between these two.'}
          </EmptyState>
        )}
      </Card>
      <ChipPicker even label="Chart range" options={RANGES} value={range} onChange={setRange} />
      <View className="flex-row flex-wrap gap-2">
        <Stat label="Low" value={lows.length ? formatRate(Math.min(...lows)) : '—'} />
        <Stat label="High" value={highs.length ? formatRate(Math.max(...highs)) : '—'} />
        <Stat label="Trades" value={String(trades.length)} />
        <Stat label="Wallets" value={String(new Set(trades.flatMap((t) => t.wallets)).size)} />
      </View>
      <Text variant="small">{`From ${plural(pair.trades.length, 'pair')} of claimed locks that name each other. Medians, so one person trading with themselves can't move the rate much.`}</Text>
    </Screen>
  );
}

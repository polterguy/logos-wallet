import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatAmount } from '@/core';
import { useOnline } from '@/shared/api/online';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { backupState } from '@/shared/keys';
import { hostOf, money, signed, signedPercent } from '@/shared/lib/format';
import { parseLink } from '@/shared/lib/links';
import { ago } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { syncAll, useFollow, type PairSummary } from '@/shared/sync';
import {
  NameAvatar,
  ActionButton,
  Card,
  ChangeBadge,
  ChipPicker,
  ConnectionBanner,
  EmptyState,
  IconButton,
  LinkButton,
  ListCard,
  Notice,
  QrScanner,
  Row,
  Screen,
  SectionTitle,
  Text,
} from '@/shared/ui';
import { MASK, TotalBalance, useHidden } from '@/shared/ui/blocks/balance';
import { directionOf, LineChart, Sparkline } from '@/shared/ui/blocks/charts';
import { HistoryRow } from '../components/history-row';
import { HomeSkeleton } from '../components/home-skeleton';
import { ProfileButton } from '../components/profile-button';
import { useWaitingItems, WaitingSheet } from '../components/waiting-sheet';
import { RANGE_WORDS, RANGES, type Holding, type Range } from '../lib/portfolio';
import { useHoldings, usePortfolio } from '../queries/wallet';

export function HomeScreen({ switcher }: { switcher?: ReactNode }) {
  const [range, setRange] = useState<Range>('1W');
  const [scanning, setScanning] = useState(false);
  const [bell, setBell] = useState(false);
  const data = useHoldings();
  const total = usePortfolio(data, range);
  const current = useCurrentEconomy();
  const follow = useFollow(current, 15_000);
  const online = useOnline((s) => s.online);
  const toast = useToast((s) => s.show);
  const waiting = useWaitingItems();
  const { home, holdings, recent, economies } = data;

  const needs = (what: string, go: () => void) => () =>
    online ? go() : toast(`You're offline. ${what}`, 'err');
  const onScan = (text: string) => {
    const link = parseLink(text);
    if (!link) {
      toast("That isn't a LOGOS code", 'err');
      return false;
    }
    const q = (v: string) => encodeURIComponent(v);
    if (link.kind === 'economy') router.push(`/economies/add?id=${link.id}&server=${q(link.server)}`);
    else if (link.kind === 'pay')
      router.push(
        `/wallet/review?key=${q(link.key)}&economy=${link.economy}${link.amount ? `&amount=${link.amount}` : ''}`,
      );
    else if (link.kind === 'deal') router.push(`/exchange/deal/${link.data}`);
    else router.push(`/wallet/send?key=${q(link.key)}`);
    return true;
  };

  let body: ReactNode;
  if (data.isLoading) body = <HomeSkeleton label="Opening your ledgers" />;
  else if (!economies.length)
    body = (
      <EmptyState
        icon="wallet"
        title="Join your first economy"
        action={
          <ActionButton label="Add an economy" icon="plus" onPress={() => router.push('/economies/add')} />
        }
      >
        Scan the QR code of a community that uses LOGOS, or enter its id. Your phone checks its whole ledger
        before you join.
      </EmptyState>
    );
  else if (!holdings.length || !home || !total)
    body = (
      <EmptyState
        icon="user"
        title="You aren’t registered anywhere yet"
        action={<ActionButton label="See your economies" onPress={() => router.push('/economies')} />}
      >
        Register your wallet in an economy and people there can pay you.
      </EmptyState>
    );
  else
    body = (
      <>
        <View className="gap-1">
          <Text variant="sub">{`Total value · in ${home.symbol}`}</Text>
          <TotalBalance value={formatAmount(total.total, home.precision)} symbol={home.symbol} />
          <Change
            change={total.change}
            ratio={total.ratio}
            precision={home.precision}
            words={online ? RANGE_WORDS[range] : `last verified ${ago(home.verified_at)}`}
          />
          {total.unpriced ? (
            <Text variant="small">{`Without ${total.unpriced === 1 ? 'one currency' : `${total.unpriced} currencies`} nobody has traded for ${home.symbol} yet.`}</Text>
          ) : null}
        </View>
        <Card className="px-2 py-3">
          <LineChart
            points={total.points}
            tone={directionOf(total.points)}
            label={`${total.change < 0n ? 'Down' : 'Up'} ${formatAmount(total.change < 0n ? -total.change : total.change, home.precision)} ${home.symbol} ${RANGE_WORDS[range]}`}
          />
        </Card>
        <ChipPicker even options={RANGES} value={range} onChange={setRange} label="Chart range" />
        <View className="flex-row flex-wrap gap-2.5">
          <ActionButton
            grow
            icon="send"
            label="Send"
            onPress={needs(`Sending needs ${current?.name ?? 'the economy'}'s server.`, () =>
              router.push('/wallet/send'),
            )}
          />
          <ActionButton
            grow
            icon="recv"
            label="Receive"
            variant="secondary"
            onPress={() => router.push('/wallet/receive')}
          />
          <ActionButton
            grow
            icon="swap"
            label="Trade"
            variant="secondary"
            onPress={needs('A trade needs both servers.', () => router.push('/exchange/deal/new'))}
          />
        </View>
        <SectionTitle
          title="Holdings"
          right={
            <>
              <LinkButton label="History" onPress={() => router.push('/wallet/history')} />
              <LinkButton label={`All ${economies.length}`} onPress={() => router.push('/economies')} />
            </>
          }
        />
        <ListCard>
          {holdings.map((h) => (
            <HoldingRow key={h.economy.id} holding={h} home={home} pairs={data.pairs} />
          ))}
        </ListCard>
        {recent.length ? (
          <>
            <SectionTitle title="Recent" />
            <ListCard>
              {recent.slice(0, 5).map((r) => (
                <HistoryRow key={r.economy.id + r.item.sequence} recent {...r} />
              ))}
            </ListCard>
          </>
        ) : null}
      </>
    );

  return (
    <Screen
      testID="home"
      header={<ProfileButton />}
      right={
        <>
          <IconButton
            icon="scan"
            label="Scan a QR code"
            onPress={needs("Scanning works once you're back.", () => setScanning(true))}
          />
          <IconButton
            icon="bell"
            label="Notifications"
            badge={waiting.length}
            onPress={() => setBell(true)}
          />
        </>
      }
      onRefresh={syncAll}
      banner={
        <>
          {switcher}
          <ConnectionBanner
            verifiedAt={current?.verified_at}
            unreachable={follow.unreachable && current ? hostOf(current.home) : undefined}
            onRetry={() => void follow.refresh()}
          />
          {current?.status === 'alert' ? (
            <Notice
              tone="danger"
              icon="alert"
              title={`${current.name}'s ledger failed a check`}
              action={<LinkButton label="See what differs" onPress={() => router.push('/ledger/verify')} />}
            >
              The app stopped there and sends nothing.
            </Notice>
          ) : null}
          {backupState().savedAt ? null : (
            <Notice
              tone="warn"
              icon="shield"
              title="Back up your key"
              action={<LinkButton label="Back up now" onPress={() => router.push('/backup')} />}
            >
              Without a backup, losing this phone means losing your money.
            </Notice>
          )}
        </>
      }
    >
      {body}
      <QrScanner
        open={scanning}
        title="Scan any LOGOS code"
        onClose={() => setScanning(false)}
        onScan={onScan}
      />
      <WaitingSheet open={bell} onClose={() => setBell(false)} items={waiting} />
    </Screen>
  );
}

function Change({
  change,
  ratio,
  precision,
  words,
}: {
  change: bigint;
  ratio?: number;
  precision: number;
  words: string;
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-3">
      {change === 0n ? null : (
        <ChangeBadge
          value={change < 0n ? -1 : 1}
          text={`${signed(change, precision)}${ratio === undefined ? '' : ` (${Math.abs(ratio * 100).toFixed(1)}%)`}`}
        />
      )}
      <Text variant="small">{change === 0n ? `No change ${words}` : words}</Text>
    </View>
  );
}

function HoldingRow({
  holding: h,
  home,
  pairs,
}: {
  holding: Holding;
  home: Holding['economy'];
  pairs: PairSummary[];
}) {
  const { hidden } = useHidden();
  const points = useMemo(() => h.series.map((p, i) => ({ x: i, y: Number(p.balance) })), [h.series]);
  const pair = pairs.find(
    (p) => [p.a.id, p.b.id].includes(h.economy.id) && [p.a.id, p.b.id].includes(home.id),
  );
  // The pair's change is b per a; from the other side it moves the other way.
  const change =
    h.economy.id === home.id || pair?.change === undefined
      ? undefined
      : pair.a.id === h.economy.id
        ? pair.change
        : 1 / (1 + pair.change) - 1;
  const value =
    h.value === undefined
      ? 'no rate yet'
      : `${h.economy.id === home.id ? '' : '≈ '}${formatAmount(h.value, home.precision)}`;
  return (
    <Row
      testID={`holding-${h.economy.symbol}`}
      left={<NameAvatar name={h.economy.name} id={h.economy.id} />}
      title={h.economy.name}
      subtitle={`${hidden ? `${MASK} ${h.economy.symbol}` : money(h.balance, h.economy)}${h.elder ? ' · elder' : ''}`}
      onPress={() => router.push(`/economies/${h.economy.id}`)}
      right={
        <View className="flex-row items-center gap-3">
          {points.length > 2 ? <Sparkline points={points} /> : null}
          <View className="items-end gap-0.5">
            <Text variant="mono-lg">{hidden ? MASK : value}</Text>
            {change === undefined ? null : <ChangeBadge plain value={change} text={signedPercent(change)} />}
          </View>
        </View>
      }
    />
  );
}

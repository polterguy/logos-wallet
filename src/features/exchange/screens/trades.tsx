import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useNames, useTrades } from '@/shared/db/hooks';
import { isOpen, type TradeRow } from '@/shared/db/trades';
import { parseLink } from '@/shared/lib/links';
import { clock, duration, now, shortDay } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import {
  NameAvatar,
  ActionButton,
  StatusBadge,
  EmptyState,
  IconButton,
  ListCard,
  QrScanner,
  Row,
  Screen,
  SectionTitle,
  Sheet,
  Text,
} from '@/shared/ui';
import { moneyOf } from '../components/deal-summary';
import { sides } from '../lib/check';
import { advanceAll, dealOf } from '../lib/engine';

export function TradesScreen({ onOpen }: { onOpen?: (hashlock: string) => void }) {
  const trades = useTrades().filter((t) => t.status !== 'declined');
  const [asking, setAsking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const toast = useToast((s) => s.show);
  const open = trades.filter(isOpen);
  const finished = trades.filter((t) => !isOpen(t));
  const take = (text: string) => {
    const link = parseLink(text);
    if (link?.kind !== 'deal') {
      toast("That isn't a deal link", 'err');
      return false;
    }
    setAsking(false);
    router.push(`/exchange/deal/${link.data}`);
    return true;
  };
  const rows = (list: TradeRow[]) => (
    <ListCard>
      {list.map((t) => (
        <TradeLine
          key={t.hashlock}
          trade={t}
          onPress={() => (onOpen ? onOpen(t.hashlock) : router.push(`/exchange/trade/${t.hashlock}`))}
        />
      ))}
    </ListCard>
  );
  return (
    <Screen
      title="Trades"
      back
      width="list"
      onRefresh={advanceAll}
      right={<IconButton icon="plus" label="New deal" onPress={() => router.push('/exchange/deal/new')} />}
    >
      <View className="flex-row flex-wrap gap-2.5">
        <ActionButton grow icon="plus" label="New deal" onPress={() => router.push('/exchange/deal/new')} />
        <ActionButton
          grow
          icon="scan"
          label="Open a deal"
          variant="secondary"
          onPress={() => setAsking(true)}
        />
      </View>
      {open.length ? (
        <>
          <SectionTitle title="Open" />
          {rows(open)}
        </>
      ) : null}
      {finished.length ? (
        <>
          <SectionTitle title="Finished" />
          {rows(finished)}
        </>
      ) : null}
      {trades.length ? null : (
        <EmptyState icon="swap" title="No trades yet">
          Agree on amounts with someone, then make a deal. Each of you locks your half, so nobody has to go
          first on trust.
        </EmptyState>
      )}
      <Sheet open={asking} onClose={() => setAsking(false)} title="Open a deal">
        <Text variant="sub">Scan the code they show you, or copy the link they sent and paste it here.</Text>
        <ActionButton icon="scan" label="Scan the code" onPress={() => setScanning(true)} />
        <ActionButton
          icon="copy"
          label="Paste the link"
          variant="secondary"
          onPress={() => void Clipboard.getStringAsync().then(take)}
        />
      </Sheet>
      <QrScanner open={scanning} title="Scan a deal" onClose={() => setScanning(false)} onScan={take} />
    </Screen>
  );
}

function TradeLine({ trade: t, onPress }: { trade: TradeRow; onPress: () => void }) {
  const names = useNames();
  const d = dealOf(t);
  const s = sides(d, t.role);
  const left = Number(t.role === 'maker' ? d.maker_expires : d.taker_expires_max) - now();
  const look = {
    preparing: {
      detail: 'checking whether your lock landed',
      chip: <StatusBadge tone="info" label="Checking" />,
      icon: 'clock',
      tone: 'info',
    },
    waiting: {
      detail: `${t.role === 'maker' ? 'waiting for their lock' : 'waiting for them to claim'} · ${left > 0 ? `${duration(left)} left` : 'getting your half back'}`,
      chip: <StatusBadge tone="info" label={t.role === 'maker' ? 'Step 3' : 'Step 4'} />,
      icon: 'swap',
      tone: 'info',
    },
    claimable: {
      detail: `claim before ${clock(Number(t.role === 'maker' ? d.taker_expires_max : d.maker_expires))}`,
      chip: <StatusBadge tone="warn" label="Claim now" />,
      icon: 'swap',
      tone: 'warn',
    },
    complete: { detail: `${shortDay(t.updated)} · complete`, chip: undefined, icon: 'check', tone: 'accent' },
    refunded: { detail: `${shortDay(t.updated)} · refunded`, chip: undefined, icon: 'refresh', tone: 'info' },
    one_sided: {
      detail: `${shortDay(t.updated)} · one side only`,
      chip: <StatusBadge tone="danger" label="Evidence kept" />,
      icon: 'alert',
      tone: 'danger',
    },
    declined: { detail: 'declined', chip: undefined, icon: 'x', tone: 'info' },
  } as const;
  const l = look[t.status];
  return (
    <Row
      testID={`trade-${t.status}`}
      left={<NameAvatar icon={l.icon} tone={l.tone} />}
      title={`${moneyOf(s.mine.economy, s.mine.amount)} → ${moneyOf(s.theirs.economy, s.theirs.amount)}`}
      subtitle={`With ${names.of(s.other)} · ${l.detail}`}
      right={l.chip}
      onPress={onPress}
    />
  );
}

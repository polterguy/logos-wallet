import { router } from 'expo-router';
import { formatAmount } from '@/core';
import type { EconomyRow } from '@/shared/db/economies';
import { useNames, useTrades } from '@/shared/db/hooks';
import { signed } from '@/shared/lib/format';
import { ago, clock, day, isoDay, now } from '@/shared/lib/time';
import type { HistoryItem } from '@/shared/sync';
import { NameAvatar, Row, Text } from '@/shared/ui';
import { MASK, useHidden } from '@/shared/ui/blocks/balance';

/** One movement, in plain words. `recent` is the short form on Home, with the currency. */
export function HistoryRow({
  item,
  economy,
  recent,
}: {
  item: HistoryItem;
  economy: EconomyRow;
  recent?: boolean;
}) {
  const names = useNames();
  const { hidden } = useHidden();
  const trade = useTrades().find((t) => item.lock && (t.my_lock === item.lock || t.their_lock === item.lock));
  const other = item.other ? names.of(item.other) : '';
  const when = item.time
    ? recent
      ? ago(item.time)
      : isoDay(item.time) === isoDay(now())
        ? clock(item.time)
        : day(item.time)
    : '';
  const look = {
    sent: { title: other, icon: undefined, detail: recent ? 'Sent' : '' },
    received: { title: other, icon: undefined, detail: recent ? 'Received' : '' },
    trade: {
      title: `Trade with ${other}`,
      icon: 'swap' as const,
      detail:
        item.type === 'exchange.lock'
          ? item.expires && item.expires > now()
            ? `locked until ${clock(item.expires)}`
            : 'locked'
          : item.type === 'exchange.claim'
            ? 'claimed'
            : 'refunded',
    },
    mint: {
      title: item.type === 'genesis' ? `${economy.name} began` : 'Minted by the elders',
      icon: 'mint' as const,
      detail: item.type === 'genesis' ? 'first supply' : '',
    },
    joined: { title: `You joined ${economy.name}`, icon: 'user' as const, detail: '' },
  }[item.kind];
  const subtitle = [
    recent ? look.detail : when,
    recent ? when : look.detail,
    recent ? economy.symbol : `entry ${item.sequence}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const amount = item.kind === 'joined' ? '' : hidden ? MASK : signed(item.change, economy.precision);
  const open = () => {
    if (trade) router.push(`/exchange/trade/${trade.hashlock}`);
    else router.push(`/wallet/transfer/${item.operation}?economy=${economy.id}`);
  };
  return (
    <Row
      left={
        look.icon ? (
          <NameAvatar icon={look.icon} tone={item.kind === 'trade' ? 'warn' : 'accent'} />
        ) : (
          <NameAvatar name={other} id={item.other} />
        )
      }
      title={look.title}
      subtitle={subtitle}
      onPress={open}
      accessibilityLabel={`${look.title}, ${item.change < 0n ? 'minus' : 'plus'} ${formatAmount(item.change < 0n ? -item.change : item.change, economy.precision)} ${economy.symbol}, ${subtitle}`}
      right={
        <Text variant="mono-lg" tone={item.change > 0n ? 'accent' : 'default'}>
          {amount}
        </Text>
      }
    />
  );
}

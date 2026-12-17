import { View } from 'react-native';
import { formatAmount } from '@/core';
import { getEconomy } from '@/shared/db/economies';
import { hostOf } from '@/shared/lib/format';
import type { DealLink } from '@/shared/lib/deal';
import { Glass, AppIcon, Text } from '@/shared/ui';
import { sides, type Role } from '../lib/check';

export const amountOf = (economy: string, units: string) => {
  const e = getEconomy(economy);
  return e
    ? { value: formatAmount(units, e.precision), symbol: e.symbol, name: e.name }
    : { value: units, symbol: 'units', name: 'an economy you haven’t added' };
};
export const moneyOf = (economy: string, units: string) => {
  const a = amountOf(economy, units);
  return `${a.value} ${a.symbol}`;
};

export function DealSummary({ deal, role }: { deal: DealLink; role: Role }) {
  const s = sides(deal, role);
  const side = (label: string, economy: string, home: string, units: string, right?: boolean) => {
    const a = amountOf(economy, units);
    return (
      <View
        className="shrink grow basis-24 gap-0.5"
        accessible
        accessibilityLabel={`${label} ${a.value} ${a.symbol} on ${a.name}`}
      >
        <Text variant="small" align={right ? 'right' : 'left'}>
          {label}
        </Text>
        <Text variant="title" align={right ? 'right' : 'left'}>
          {a.value}
        </Text>
        <Text
          variant="small"
          align={right ? 'right' : 'left'}
        >{`${a.symbol} on ${getEconomy(economy)?.name ?? hostOf(home)}`}</Text>
      </View>
    );
  };
  return (
    <Glass className="flex-row items-center gap-2 p-4">
      {side('You give', s.mine.economy, s.mine.home, s.mine.amount)}
      <View className="size-9 items-center justify-center rounded-full bg-muted">
        <AppIcon name="swap" size={17} />
      </View>
      {side('You get', s.theirs.economy, s.theirs.home, s.theirs.amount, true)}
    </Glass>
  );
}

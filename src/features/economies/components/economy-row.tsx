import type { EconomyRow as Economy } from '@/shared/db/economies';
import { money, plural } from '@/shared/lib/format';
import { walletIn, useVerifiedState } from '@/shared/sync';
import { NameAvatar, StatusBadge, AppIcon, Row } from '@/shared/ui';
import { usePendingCount } from '../queries/economies';

export const movedAway = (e: Economy) => (JSON.parse(e.genesis) as { server: string }).server !== e.home;

export function EconomyRow({
  economy,
  selected,
  onPress,
}: {
  economy: Economy;
  selected?: boolean;
  onPress: () => void;
}) {
  const mine = walletIn(useVerifiedState(economy.id));
  const pending = usePendingCount(economy, mine.elder).data ?? 0;
  const parts = [
    mine.registered ? money(mine.balance, economy) : 'Not registered',
    `${plural(Number(economy.head_seq) + 1, 'entry', 'entries')}`,
    mine.elder ? 'elder' : '',
    pending ? `${plural(pending, 'vote')} waiting` : movedAway(economy) ? 'moved to a new server' : 'home',
  ].filter(Boolean);
  const right =
    economy.status === 'alert' ? (
      <StatusBadge tone="danger" icon="alert" label="Warning" />
    ) : economy.status === 'unsupported' ? (
      <StatusBadge tone="warn" icon="alert" label="Update" />
    ) : selected ? (
      <AppIcon name="check" size={18} color="accent" />
    ) : pending ? (
      <StatusBadge tone="info" label="Vote" />
    ) : movedAway(economy) ? (
      <StatusBadge tone="warn" icon="server" label="Moved" />
    ) : undefined;
  return (
    <Row
      left={<NameAvatar name={economy.name} id={economy.id} />}
      title={economy.name}
      subtitle={parts.join(' · ')}
      right={right}
      onPress={onPress}
    />
  );
}

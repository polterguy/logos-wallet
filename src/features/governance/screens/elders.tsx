import { router } from 'expo-router';
import { useMemo } from 'react';
import { useCurrentEconomy, useEntries, useNames } from '@/shared/db/hooks';
import { plural } from '@/shared/lib/format';
import { useMyWallet, useVerifiedState } from '@/shared/sync';
import {
  NameAvatar,
  ActionButton,
  StatusBadge,
  EmptyState,
  ListCard,
  Notice,
  Row,
  Screen,
} from '@/shared/ui';
import { useDelegates } from '../queries/governance';

export function EldersScreen({ embedded }: { embedded?: boolean }) {
  const economy = useCurrentEconomy();
  const state = useVerifiedState(economy?.id);
  const mine = useMyWallet(economy?.id);
  const entries = useEntries(economy?.id).data;
  const names = useNames();
  const elders = useMemo(() => {
    const since = new Map<string, number>();
    for (const e of entries ?? []) {
      if (e.type === 'genesis') since.set((JSON.parse(e.payload) as { founder: string }).founder, 0);
      if (e.type === 'elder.add') since.set((JSON.parse(e.payload) as { elder: string }).elder, e.sequence);
    }
    return [...(state?.elders ?? [])]
      .map((key) => ({ key, since: since.get(key) }))
      .sort((a, b) => (a.since ?? 0) - (b.since ?? 0));
  }, [entries, state]);
  const delegates = useDelegates(
    economy,
    elders.map((e) => e.key),
  );
  if (!economy || !state)
    return (
      <Screen title="Elders" back>
        <EmptyState icon="users" title="Join an economy first" />
      </Screen>
    );
  const needed = Math.floor(elders.length / 2) + 1;
  return (
    <Screen
      title="Elders"
      subtitle={`${economy.name} · ${plural(elders.length, 'elder')} · version ${state.eldersVersion}`}
      back={!embedded}
      width="list"
    >
      <Notice
        tone="info"
        icon="users"
      >{`Each elder has one vote, whatever their balance. A proposal needs ${plural(needed, 'yes vote')}, more than half.`}</Notice>
      <ListCard>
        {elders.map((e) => (
          <Row
            key={e.key}
            left={<NameAvatar name={names.of(e.key)} id={e.key} />}
            title={names.of(e.key)}
            subtitle={[
              state.genesis.founder === e.key ? 'Founder' : '',
              e.since === undefined ? 'Elder' : `elder since entry ${e.since}`,
            ]
              .filter(Boolean)
              .join(' · ')}
            right={delegates?.has(e.key) ? <StatusBadge icon="key" label="Delegate set" /> : undefined}
          />
        ))}
      </ListCard>
      {mine.registered ? (
        <ActionButton
          label="Propose a new elder"
          icon="plus"
          variant="secondary"
          onPress={() => router.push('/govern/new?type=elder.add')}
        />
      ) : null}
    </Screen>
  );
}

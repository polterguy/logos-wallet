import { router } from 'expo-router';
import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { useOnline } from '@/shared/api/online';
import { useArchives, useCurrentEconomy } from '@/shared/db/hooks';
import { plural } from '@/shared/lib/format';
import { serverTime, shortDay } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { keepArchive, useMyWallet } from '@/shared/sync';
import {
  NameAvatar,
  Card,
  StatusBadge,
  EmptyState,
  LinkButton,
  ListCard,
  Notice,
  Row,
  Screen,
  SkeletonRows,
  Text,
} from '@/shared/ui';
import { useCheckpoints } from '../queries/ledger';

export function CheckpointsScreen() {
  const economy = useCurrentEconomy();
  const checkpoints = useCheckpoints(economy);
  const archives = useArchives(economy?.id ?? '');
  const mine = useMyWallet(economy?.id);
  const online = useOnline((s) => s.online);
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState('');
  if (!economy) return <Screen title="Checkpoints" back />;
  const list = checkpoints.data ?? [];
  const keep = async (id: string) => {
    setBusy(id);
    try {
      const a = await keepArchive(economy, id);
      toast(`Archive of entries ${a.from_seq} to ${a.to_seq} verified and kept`);
    } catch (e) {
      toast(errorText(e), 'err');
    } finally {
      setBusy('');
    }
  };
  return (
    <Screen
      title="Checkpoints"
      subtitle={economy.name}
      back
      width="list"
      onRefresh={() => checkpoints.refetch()}
    >
      <Text tone="ink2">
        Statements of the whole state, signed by most elders. Each one extends the one before.
      </Text>
      {checkpoints.isLoading ? (
        <Card>
          <SkeletonRows />
        </Card>
      ) : checkpoints.isError ? (
        <Notice tone="warn" icon="alert">
          {errorText(checkpoints.error)}
        </Notice>
      ) : list.length ? (
        <ListCard>
          {list.map((c) => {
            const kept = archives.some((a) => a.checkpoint === c.id);
            const made = serverTime(c.created);
            const pending = c.status === 'pending';
            return (
              <Row
                key={c.id}
                left={<NameAvatar icon="shield" tone={pending ? 'info' : 'accent'} />}
                title={`Entry ${c.sequence}${made ? ` · ${shortDay(made)}` : ''}`}
                subtitle={[
                  pending ? 'Pending' : 'Ratified',
                  `${c.signers} of ${c.elders} elders signed`,
                  c.squash === 'done'
                    ? 'history squashed'
                    : c.squash === 'requested'
                      ? 'squash requested'
                      : '',
                  c.matches === false ? 'differs from your ledger' : c.matches ? 'matches your ledger' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                right={
                  c.matches === false ? (
                    <StatusBadge tone="danger" icon="alert" label="Differs" />
                  ) : pending ? (
                    <StatusBadge tone="warn" label="Pending" />
                  ) : kept ? (
                    <StatusBadge icon="dl" label="Archive kept" />
                  ) : c.squash !== 'done' ? (
                    <LinkButton
                      label={busy === c.id ? 'Checking…' : 'Keep archive'}
                      disabled={!!busy || !online}
                      onPress={() => void keep(c.id)}
                    />
                  ) : undefined
                }
                onPress={pending && mine.elder ? () => router.push('/elder/to-sign') : undefined}
              />
            );
          })}
        </ListCard>
      ) : (
        <EmptyState icon="shield" title={online ? 'No checkpoints yet' : 'Checkpoints need a connection'}>
          {online ? 'The server’s operator proposes them and the elders sign.' : undefined}
        </EmptyState>
      )}
      <ListCard>
        <Row
          icon="dl"
          title="Archives on this phone"
          subtitle={
            archives.length
              ? `${plural(archives.length, 'archive')} kept · entries ${archives.at(-1)?.from_seq} to ${archives[0].to_seq}`
              : 'None yet'
          }
          onPress={() => router.push('/ledger/archives')}
        />
      </ListCard>
      <Text variant="small">{`With every archive kept, you can replay ${economy.name} from its first entry, even after the server deletes old ones.`}</Text>
    </Screen>
  );
}

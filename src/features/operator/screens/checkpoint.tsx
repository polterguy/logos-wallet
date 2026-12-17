import { useState } from 'react';
import { ActionButton, StatusBadge, EmptyState, ListCard, Row, Screen, Text } from '@/shared/ui';
import { ConfirmSheet } from '../components/confirm-sheet';
import { useProposeCheckpoint, useRequestSquash, useServer, useServerCheckpoints } from '../queries/operator';

export function CheckpointScreen() {
  const info = useServer().data?.info;
  const pending = useServerCheckpoints().data?.find((c) => c.status === 'pending');
  const propose = useProposeCheckpoint();
  const [open, setOpen] = useState(false);
  return (
    <Screen
      title="Propose a checkpoint"
      subtitle={info?.name}
      back
      footer={
        info ? (
          <ActionButton
            icon="shield"
            label={`Propose the state at entry ${info.sequence}`}
            onPress={() => setOpen(true)}
          />
        ) : undefined
      }
    >
      <Text tone="ink2">
        A checkpoint says what every balance was at one entry. Elders check it on their own phones and sign.
        Once most have signed, it is ratified.
      </Text>
      {pending ? (
        <ListCard>
          <Row
            icon="clock"
            title={`Entry ${pending.sequence}`}
            subtitle="Waiting for the elders. A new proposal replaces it"
            right={<StatusBadge tone="warn" label="Pending" />}
          />
        </ListCard>
      ) : null}
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Propose this checkpoint?"
        text={`The elders of ${info?.name} will be asked to sign the state at entry ${info?.sequence}.${pending ? ` It replaces the pending one at entry ${pending.sequence}.` : ''}`}
        action="Propose it"
        busy={propose.isPending}
        run={() =>
          propose
            .mutateAsync()
            .then(() => `Checkpoint proposed at entry ${info?.sequence} · waiting for the elders`)
        }
      />
    </Screen>
  );
}

export function SquashScreen() {
  const info = useServer().data?.info;
  const list = useServerCheckpoints();
  const squash = useRequestSquash();
  const [picked, setPicked] = useState<{ id: string; sequence: string }>();
  const compacted = BigInt(info?.compacted_to ?? '-1');
  const ready = (list.data ?? []).filter(
    (c) => c.status === 'ratified' && c.squash !== 'done' && BigInt(c.sequence) > compacted,
  );
  return (
    <Screen title="Request a squash" subtitle={info?.name} back>
      <Text tone="ink2">
        A squash deletes old entries from the server once most elders sign. Balances, elders and the ledger’s
        hashes stay the same. Anyone who wants the history should keep its archive first.
      </Text>
      {ready.length ? (
        <ListCard>
          {ready.map((c) => (
            <Row
              key={c.id}
              icon="shield"
              title={`Up to entry ${c.sequence}`}
              subtitle={
                c.squash === 'requested' ? 'Requested · waiting for the elders' : 'Ratified checkpoint'
              }
              onPress={c.squash === 'requested' ? undefined : () => setPicked(c)}
            />
          ))}
        </ListCard>
      ) : list.isLoading ? null : (
        <EmptyState icon="shield" title="No checkpoint to squash">
          Propose one, and wait until most elders have signed it.
        </EmptyState>
      )}
      <ConfirmSheet
        open={!!picked}
        onClose={() => setPicked(undefined)}
        title={`Delete entries up to ${picked?.sequence ?? ''}?`}
        text="Nothing is deleted yet. The elders are asked first, and the server deletes the entries when most have signed. That can’t be undone on this server."
        action="Ask the elders"
        danger
        busy={squash.isPending}
        run={() =>
          squash
            .mutateAsync(picked?.id ?? '')
            .then(() => `Squash requested up to entry ${picked?.sequence} · waiting for the elders`)
        }
      />
    </Screen>
  );
}

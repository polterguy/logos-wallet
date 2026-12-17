import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { FormInput } from '@/shared/forms';
import { hostOf } from '@/shared/lib/format';
import { ago, serverTime } from '@/shared/lib/time';
import { ActionButton, StatusBadge, ListCard, Notice, Row, Screen, Text } from '@/shared/ui';
import { ConfirmSheet } from '../components/confirm-sheet';
import { useReplica, useServer, useStartReplica, useSyncReplica } from '../queries/operator';
import { replicaSchema } from '../schemas/operator';

export function ReplicaScreen() {
  const server = useServer();
  const replica = useReplica().data;
  const start = useStartReplica();
  const sync = useSyncReplica();
  const [source, setSource] = useState<string>();
  const [syncing, setSyncing] = useState(false);
  const form = useForm({ resolver: zodResolver(replicaSchema), defaultValues: { source: '' } });
  const active = !!replica?.source;
  const synced = serverTime(replica?.synced);
  const info = server.data?.info;
  return (
    <Screen
      title="Replica"
      back
      footer={
        active ? (
          <ActionButton icon="refresh" label="Fetch new entries now" onPress={() => setSyncing(true)} />
        ) : info ? undefined : (
          <ActionButton
            label="Follow this economy"
            onPress={() => void form.handleSubmit((v) => setSource(v.source))()}
          />
        )
      }
    >
      <Text tone="ink2">
        A replica keeps a checked copy of another server’s economy. It answers questions and takes no
        transfers, so people can compare, and nothing is lost if the home goes down.
      </Text>
      {active ? (
        <ListCard>
          <Row
            icon="server"
            title={hostOf(replica.source ?? '')}
            subtitle={`${synced ? `Synced ${ago(synced)}` : 'Not synced yet'}${replica.error ? ` · ${replica.error}` : ''}`}
            right={
              <StatusBadge
                tone={replica.status === 'error' ? 'danger' : 'up'}
                label={replica.status === 'error' ? 'Error' : 'Following'}
              />
            }
          />
        </ListCard>
      ) : info ? (
        <Notice
          tone="info"
          icon="info"
        >{`This server is ${info.name}'s own server, so it can't be a replica.`}</Notice>
      ) : (
        <FormProvider {...form}>
          <FormInput
            name="source"
            label="Server to follow"
            required
            mono
            keyboardType="url"
            placeholder="https://"
          />
        </FormProvider>
      )}
      <ConfirmSheet
        open={!!source}
        onClose={() => setSource(undefined)}
        title="Follow this economy?"
        text={`This server downloads everything from ${source ? hostOf(source) : ''} and checks it before it installs anything.`}
        action="Start the replica"
        busy={start.isPending}
        run={() =>
          start.mutateAsync(source ?? '').then(() => `Now following ${source ? hostOf(source) : ''}`)
        }
      />
      <ConfirmSheet
        open={syncing}
        onClose={() => setSyncing(false)}
        title="Fetch new entries?"
        text="The server fetches up to 1,000 entries and checks each one. The first that fails stops it."
        action="Fetch them"
        busy={sync.isPending}
        run={() => sync.mutateAsync().then(() => 'Replica is up to date')}
      />
    </Screen>
  );
}

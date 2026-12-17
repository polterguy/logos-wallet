import { router } from 'expo-router';
import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { hostOf } from '@/shared/lib/format';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, EmptyState, ListCard, Notice, Row, Screen } from '@/shared/ui';
import { signOut, useServer } from '../queries/operator';

export function OperatorScreen() {
  const operator = useSession((s) => s.operator);
  const server = useServer();
  const toast = useToast((s) => s.show);
  const [out, setOut] = useState(false);
  if (out || !operator)
    return (
      <Screen title="Operator" back>
        <EmptyState
          icon="server"
          title={out ? 'Signed out of Magic' : 'Sign in first'}
          action={
            <ActionButton
              label={out ? 'Back to settings' : 'Sign in'}
              onPress={() => (out ? router.dismissTo('/settings') : router.replace('/operator/sign-in'))}
            />
          }
        />
      </Screen>
    );
  const info = server.data?.info;
  const known = server.isSuccess;
  return (
    <Screen
      title="Operator"
      subtitle={`${hostOf(operator.server)} · signed in as ${operator.username}`}
      back
      onRefresh={() => server.refetch()}
    >
      <Notice tone="info" icon="server">
        Operator tools need your Magic login, not a key. None of them can move money or change the elders.
      </Notice>
      {server.isError ? (
        <Notice tone="warn" icon="alert">
          {errorText(server.error)}
        </Notice>
      ) : null}
      <ListCard>
        <Row
          icon="plus"
          iconColor="accent"
          title="Create an economy"
          subtitle="Submit a genesis signed by its founder"
          onPress={() =>
            info
              ? toast(`This server already hosts ${info.name}. One economy per server.`, 'warn')
              : router.push('/operator/create')
          }
        />
        <Row
          icon="shield"
          iconColor="accent"
          title="Propose a checkpoint"
          subtitle={info ? `Of the state at entry ${info.sequence}` : known ? 'Needs an economy' : undefined}
          onPress={info ? () => router.push('/operator/checkpoint') : undefined}
        />
        <Row
          icon="trash"
          iconColor="accent"
          title="Request a squash"
          subtitle={info ? 'Of a ratified checkpoint' : known ? 'Needs an economy' : undefined}
          onPress={info ? () => router.push('/operator/squash') : undefined}
        />
        <Row
          icon="dl"
          iconColor="accent"
          title="Backups"
          subtitle="Download, verify and restore"
          onPress={() => router.push('/operator/backups')}
        />
        <Row
          icon="server"
          iconColor="accent"
          title="Replica"
          subtitle="Follow another server's economy"
          onPress={() => router.push('/operator/replica')}
        />
      </ListCard>
      <ActionButton
        label="Sign out of Magic"
        variant="ghost"
        onPress={() =>
          void signOut().then(() => {
            setOut(true);
            toast('Signed out of Magic', 'info');
          })
        }
      />
    </Screen>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { hostOf, shortHash } from '@/shared/lib/format';
import { dateTime } from '@/shared/lib/time';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Card, Screen, Text } from '@/shared/ui';
import { ConfirmSheet } from '../components/confirm-sheet';
import {
  shareBackup,
  useRestoreBackup,
  useServer,
  useTakeBackup,
  useVerifyBackup,
} from '../queries/operator';

export function BackupsScreen() {
  const operator = useSession((s) => s.operator);
  const server = useServer();
  const take = useTakeBackup();
  const verify = useVerifyBackup();
  const restore = useRestoreBackup();
  const toast = useToast((s) => s.show);
  const [asking, setAsking] = useState(false);
  const info = server.data?.info;
  const b = take.data;
  return (
    <Screen title="Backups" subtitle={operator ? `Operator · ${hostOf(operator.server)}` : undefined} back>
      <Card>
        <Text variant="heading">{b ? 'Latest backup' : 'Take a backup'}</Text>
        <Text variant="sub">
          {b
            ? `Taken ${dateTime(b.at)} · up to entry ${b.entry} · ${Math.max(1, Math.round(b.size / 1000))} KB · holds no keys`
            : 'Every entry this server holds, with the state and its hash. It holds no keys, because the server never has one.'}
        </Text>
        {b?.stateHash ? <Text variant="mono-sm">{`state ${shortHash(b.stateHash)}`}</Text> : null}
        <View className="flex-row flex-wrap gap-2">
          {b ? (
            <ActionButton
              grow
              size="sm"
              variant="secondary"
              icon="dl"
              label="Save"
              onPress={() =>
                void shareBackup(b).then((ok) => ok && toast(`Backup of entry ${b.entry} saved`))
              }
            />
          ) : null}
          <ActionButton
            grow
            size="sm"
            variant="secondary"
            icon="refresh"
            label="Take now"
            disabled={!info}
            loading={take.isPending}
            onPress={() =>
              take.mutate(undefined, {
                onSuccess: (x) => toast(`Backup taken at entry ${x.entry}`),
                onError: (e) => toast(errorText(e), 'err'),
              })
            }
          />
        </View>
      </Card>
      <Card>
        <Text variant="heading">Verify a backup file</Text>
        <Text variant="sub">Replays every entry in a scratch database and changes nothing.</Text>
        <ActionButton
          variant="secondary"
          icon="file"
          label="Choose file"
          loading={verify.isPending}
          onPress={() =>
            verify.mutate(undefined, {
              onSuccess: (name) => name && toast(`${name} checks out`),
              onError: (e) => toast(errorText(e), 'err'),
            })
          }
        />
      </Card>
      <Card>
        <Text variant="heading">Restore</Text>
        <Text variant="sub">
          Only on a server with no economy yet. Every entry and signature is checked before anything is
          installed.
        </Text>
        <ActionButton
          variant="secondary"
          icon="file"
          label={info ? 'This server already has an economy' : 'Restore from a file'}
          disabled={!!info || !server.isSuccess}
          onPress={() => setAsking(true)}
        />
      </Card>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        title="Restore an economy here?"
        text="This server becomes able to serve it. Wallets follow it here only after the elders approve the move."
        action="Choose the backup file"
        busy={restore.isPending}
        run={() => restore.mutateAsync().then((name) => (name ? `Restored from ${name}` : undefined))}
      />
    </Screen>
  );
}

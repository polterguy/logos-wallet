import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { useEconomies } from '@/shared/db/hooks';
import { backupFile, backupState, getDelegatePublicKey, getPublicKey } from '@/shared/keys';
import { fingerprint } from '@/shared/lib/format';
import { dateTime } from '@/shared/lib/time';
import { useEconomyStore } from '@/shared/stores/economy';
import { useToast } from '@/shared/stores/toast';
import {
  NameAvatar,
  ActionButton,
  StatusBadge,
  AppIcon,
  ListCard,
  Notice,
  Row,
  Screen,
  Text,
} from '@/shared/ui';

export function KeysScreen({
  onShareBackup,
}: {
  /** Saves a copy of the current encrypted file where the person picks. False when nothing was kept. */ onShareBackup: () => Promise<boolean>;
}) {
  const key = getPublicKey();
  const delegates = (useEconomies().data ?? []).filter((e) => getDelegatePublicKey(e.id));
  const select = useEconomyStore((s) => s.select);
  const toast = useToast((s) => s.show);
  const [, again] = useState(0);
  const state = backupState();
  const hasFile = !!backupFile();
  const share = () =>
    onShareBackup().then(
      (ok) => {
        again((n) => n + 1);
        toast(
          ok ? 'Backup saved · keep the passphrase somewhere safe' : 'Not saved · nothing was kept',
          ok ? 'ok' : 'warn',
        );
      },
      (e: unknown) => toast(errorText(e), 'err'),
    );
  return (
    <Screen title="Keys and backup" back tabBar={false}>
      {key ? (
        <ListCard>
          <Row
            left={<NameAvatar icon="key" tone="accent" />}
            title="Your key"
            subtitle={fingerprint(key)}
            mono
            right={<AppIcon name="copy" size={17} color="ink3" />}
            onPress={() => void Clipboard.setStringAsync(key).then(() => toast('Public key copied'))}
          />
          {delegates.map((e) => (
            <Row
              key={e.id}
              left={<NameAvatar icon="shield" tone="info" />}
              title={`Delegate key · ${e.name}`}
              subtitle={fingerprint(getDelegatePublicKey(e.id) ?? '')}
              mono
              onPress={() => {
                select(e.id);
                router.push('/elder/delegate');
              }}
            />
          ))}
        </ListCard>
      ) : null}
      <Text variant="small">
        One key for every economy. The private part never leaves this phone, except inside your encrypted
        backup.
      </Text>
      {state.savedAt && state.stale ? (
        <Notice tone="warn" icon="alert" title="Save your backup again">
          A delegate key or an open trade was added since. The file on this phone already has it; the copy you
          saved doesn’t.
        </Notice>
      ) : null}
      <ListCard>
        <Row
          icon="shield"
          iconColor={state.savedAt ? 'up' : 'warn'}
          title={state.savedAt ? 'Encrypted backup' : 'No backup yet'}
          subtitle={
            state.savedAt ? `Saved ${dateTime(state.savedAt)}` : 'If you lose this phone, your money is gone'
          }
          right={
            state.savedAt ? (
              <StatusBadge
                tone={state.stale ? 'warn' : 'up'}
                label={state.stale ? 'Out of date' : 'Up to date'}
              />
            ) : undefined
          }
        />
      </ListCard>
      {hasFile ? <ActionButton icon="dl" label="Save the backup file" onPress={() => void share()} /> : null}
      <ActionButton
        variant={hasFile ? 'secondary' : 'default'}
        icon="refresh"
        label={hasFile ? 'Make a new one with another passphrase' : 'Make a backup'}
        onPress={() => router.push('/settings/backup')}
      />
    </Screen>
  );
}

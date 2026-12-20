import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { FormInput } from '@/shared/forms';
import { BackupError } from '@/shared/keys';
import { fingerprint, plural } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import {
  NameAvatar,
  ActionButton,
  Card,
  AppIcon,
  LinkButton,
  ListCard,
  Row,
  Screen,
  Sheet,
  Text,
} from '@/shared/ui';
import { useImportKey, usePickBackup, useRestore } from '../queries/onboarding';
import { importKeySchema, restoreSchema } from '../schemas/onboarding';

export function RestoreScreen() {
  const toast = useToast((s) => s.show);
  const [progress, setProgress] = useState<string>();
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<string>();
  const pick = usePickBackup();
  const restore = useRestore((done, total) => setProgress(`Checking ledger ${done + 1} of ${total}`));
  const form = useForm({ resolver: zodResolver(restoreSchema), defaultValues: { passphrase: '' } });
  const file = pick.data;
  const found = restore.data;
  const ready = !!found || !!imported;

  const choose = () => pick.mutate(undefined, { onError: (e) => toast(errorText(e), 'err') });
  const submit = form.handleSubmit(async ({ passphrase }) => {
    if (!file) return choose();
    try {
      const r = await restore.mutateAsync({ text: file.text, passphrase });
      form.clearErrors();
      const parts = [
        r.economies.length ? plural(r.economies.length, 'economy', 'economies') : '',
        r.secrets.length ? plural(r.secrets.length, 'open trade') : '',
      ].filter(Boolean);
      toast(`Wallet restored${parts.length ? ` · ${parts.join(' and ')}` : ''}`);
    } catch (e) {
      if (e instanceof BackupError) form.setError('passphrase', { message: e.message });
      else toast(errorText(e), 'err');
    } finally {
      setProgress(undefined);
    }
  });

  const done = <AppIcon name="check" size={18} color="accent" />;
  return (
    <Screen
      title="Restore from a backup"
      back
      footer={
        ready ? (
          <ActionButton label="Open my wallet" onPress={() => router.dismissTo('/wallet')} />
        ) : file ? (
          <ActionButton
            label={progress ?? 'Restore my wallet'}
            loading={form.formState.isSubmitting}
            onPress={() => void submit()}
          />
        ) : (
          <ActionButton
            label="Choose the backup file"
            icon="file"
            loading={pick.isPending}
            onPress={choose}
          />
        )
      }
    >
      {file ? (
        <Card className="flex-row flex-wrap items-center gap-3">
          <NameAvatar icon="file" tone="accent" />
          <View className="shrink grow basis-32">
            <Text variant="strong">{file.name}</Text>
            <Text variant="small">{`${Math.max(1, Math.round(file.size / 1024))} KB`}</Text>
          </View>
          {ready ? null : <ActionButton size="sm" variant="secondary" label="Change" onPress={choose} />}
        </Card>
      ) : (
        <Text tone="ink2">
          Choose the .lgb file you saved, from Files, iCloud Drive or Google Drive. You will need its
          passphrase.
        </Text>
      )}
      {file && !ready ? (
        <FormProvider {...form}>
          <FormInput name="passphrase" label="Backup passphrase" required password />
        </FormProvider>
      ) : null}
      {found ? (
        <>
          <Text variant="overline">Found in this backup</Text>
          <ListCard>
            <Row
              left={<NameAvatar icon="key" tone="accent" />}
              title="Your key"
              subtitle={`Fingerprint ${fingerprint(found.publicKey)}${found.economies.length ? ` · ${plural(found.economies.length, 'economy', 'economies')}` : ''}`}
              right={done}
            />
            {found.delegates.length ? (
              <Row
                left={<NameAvatar icon="shield" tone="info" />}
                title={
                  found.delegates.length === 1 ? 'Delegate key' : `${found.delegates.length} delegate keys`
                }
                subtitle="For signing checkpoints"
                right={done}
              />
            ) : null}
            {found.secrets.length ? (
              <Row
                left={<NameAvatar icon="swap" tone="warn" />}
                title={plural(found.secrets.length, 'open trade')}
                subtitle="Secret kept, so it can still be claimed"
                right={done}
              />
            ) : null}
            {found.contacts ? (
              <Row
                left={<NameAvatar icon="users" tone="info" />}
                title={plural(found.contacts, 'contact')}
                right={done}
              />
            ) : null}
          </ListCard>
          {found.joined.waiting ? (
            <Text variant="sub">{`${plural(found.joined.waiting, 'economy', 'economies')} didn't answer. The app tries again when you open it.`}</Text>
          ) : null}
        </>
      ) : null}
      {ready ? null : (
        <View className="flex-row flex-wrap items-center gap-1">
          <Text variant="sub">Have a key from OpenSSL instead?</Text>
          <LinkButton label="Import a PKCS#8 key" onPress={() => setImporting(true)} />
        </View>
      )}
      <ImportKeySheet
        open={importing}
        onClose={() => setImporting(false)}
        onImported={(key) => {
          setImported(key);
          setImporting(false);
          toast(`Key imported · fingerprint ${fingerprint(key)}`);
        }}
      />
    </Screen>
  );
}

function ImportKeySheet({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (key: string) => void;
}) {
  const form = useForm({ resolver: zodResolver(importKeySchema), defaultValues: { key: '' } });
  const run = useImportKey();
  const submit = form.handleSubmit(async ({ key }) => {
    try {
      const publicKey = await run.mutateAsync(key);
      form.reset();
      onImported(publicKey);
    } catch (e) {
      form.setError('key', { message: errorText(e) });
    }
  });
  return (
    <Sheet open={open} onClose={onClose} title="Import a key">
      <Text variant="sub">
        Paste a P-256 private key in PKCS#8 form, base64, with or without the BEGIN and END lines.
      </Text>
      <FormProvider {...form}>
        <FormInput name="key" label="Private key" required password mono />
      </FormProvider>
      <ActionButton label="Import key" loading={form.formState.isSubmitting} onPress={() => void submit()} />
    </Sheet>
  );
}

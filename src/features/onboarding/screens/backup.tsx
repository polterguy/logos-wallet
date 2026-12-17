import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { errorText } from '@/shared/api/errors';
import { FormInput } from '@/shared/forms';
import { withXp } from '@/shared/lib/progress';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Card, ListCard, Notice, Row, Screen, Text } from '@/shared/ui';
import { useSaveBackup } from '../queries/onboarding';
import { newPassphraseSchema, strengthHint, type NewPassphrase } from '../schemas/onboarding';

/** Used by onboarding, and again from Settings for a new passphrase. */
export function BackupScreen({ onboarding = true }: { onboarding?: boolean }) {
  const form = useForm<NewPassphrase>({
    resolver: zodResolver(newPassphraseSchema),
    defaultValues: { passphrase: '', repeat: '' },
  });
  const passphrase = useWatch({ control: form.control, name: 'passphrase' });
  const save = useSaveBackup();
  const toast = useToast((s) => s.show);
  const [saved, setSaved] = useState(false);

  const submit = form.handleSubmit(async (v) => {
    try {
      const r = await save.mutateAsync(v.passphrase);
      if (!r.saved) return toast('Not saved · the share sheet was closed', 'warn');
      setSaved(true);
      toast(withXp('Backup saved · keep the passphrase somewhere safe', r.xp));
    } catch (e) {
      toast(errorText(e), 'err');
    }
  });
  const next = () => (onboarding ? router.dismissTo('/wallet') : router.back());

  return (
    <Screen
      title="Back up your key"
      subtitle={onboarding ? 'Step 2 of 2' : undefined}
      back
      footer={
        saved ? (
          <ActionButton label={onboarding ? 'Continue to my wallet' : 'Back to settings'} onPress={next} />
        ) : (
          <>
            <ActionButton
              icon="dl"
              label="Save encrypted backup"
              loading={form.formState.isSubmitting}
              onPress={() => void submit()}
            />
            {onboarding ? <ActionButton label="Later" variant="ghost" onPress={next} /> : null}
          </>
        )
      }
    >
      <Notice tone="warn" icon="alert" title="Why this matters">
        There is no account recovery in LOGOS. If you lose this phone and have no backup, your money is gone.
      </Notice>
      <FormProvider {...form}>
        <FormInput
          name="passphrase"
          label="Backup passphrase"
          required
          password
          warning={strengthHint(passphrase)}
          helper="At least 10 characters. Write it down somewhere safe."
        />
        <FormInput name="repeat" label="Repeat the passphrase" required password />
      </FormProvider>
      <Card className="gap-1.5">
        <Text variant="label">The backup holds</Text>
        <Text variant="sub">
          Your key (the same one in every economy), any delegate keys, and the secrets of open trades.
          Encrypted on this phone before it is saved.
        </Text>
      </Card>
      <ListCard>
        <Row
          icon="file"
          title="Save to Files"
          subtitle="iCloud Drive, Google Drive or this phone"
          onPress={saved ? undefined : () => void submit()}
        />
      </ListCard>
    </Screen>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { FormAmount, tryParse } from '@/shared/forms';
import { backupState, getPublicKey } from '@/shared/keys';
import { fingerprint, money } from '@/shared/lib/format';
import { payLink } from '@/shared/lib/links';
import { usePreferences } from '@/shared/stores/preferences';
import { useToast } from '@/shared/stores/toast';
import { useMyWallet } from '@/shared/sync';
import {
  ActionButton,
  Card,
  EmptyState,
  IconButton,
  LinkButton,
  Notice,
  Qr,
  Screen,
  Text,
} from '@/shared/ui';
import { requestSchema } from '../schemas/wallet';

export function ReceiveScreen({ switcher }: { switcher?: ReactNode }) {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  const key = getPublicKey();
  const name = usePreferences((s) => s.name) || 'You';
  const toast = useToast((s) => s.show);
  const form = useForm({
    resolver: zodResolver(requestSchema(economy?.precision ?? 0)),
    defaultValues: { amount: '' },
    mode: 'onChange',
  });
  const typed = useWatch({ control: form.control, name: 'amount' });
  if (!economy || !key)
    return (
      <Screen title="Receive" back>
        <EmptyState
          icon="qr"
          title="Join an economy first"
          action={<ActionButton label="Add an economy" onPress={() => router.push('/economies/add')} />}
        />
      </Screen>
    );
  const units = tryParse(typed, economy.precision);
  const link = payLink({ key, economy: economy.id, amount: units ? units.toString() : undefined });
  const copy = (text: string, done: string, tone: 'ok' | 'info') =>
    void Clipboard.setStringAsync(text).then(() => toast(done, tone));
  return (
    <Screen
      title={`Receive ${economy.symbol}`}
      back
      tabBar={false}
      right={
        <IconButton
          icon="link"
          label="Copy the payment link"
          onPress={() => copy(link, 'Payment link copied', 'info')}
        />
      }
    >
      {switcher}
      {backupState().savedAt ? null : (
        <Notice
          tone="warn"
          icon="shield"
          title="Back up before you get paid"
          action={<LinkButton label="Back up now" onPress={() => router.push('/backup')} />}
        >
          There is no account recovery in LOGOS. Without a backup, money sent here is gone if you lose this
          phone.
        </Notice>
      )}
      {mine.registered ? null : (
        <Notice
          tone="warn"
          icon="user"
          title={`You aren’t in ${economy.name} yet`}
          action={<LinkButton label="Register" onPress={() => router.push('/wallet/register')} />}
        >
          Nobody can pay this code until your wallet is registered.
        </Notice>
      )}
      <Card className="items-center">
        <Qr
          value={link}
          label={`QR code to pay you${units ? ` ${money(units, economy)}` : ''} in ${economy.name}`}
        />
        <View className="items-center gap-0.5">
          <Text variant="strong" align="center">{`${name} · ${economy.name}`}</Text>
          <Text variant="mono-sm">{`Fingerprint ${fingerprint(key)}`}</Text>
        </View>
      </Card>
      <FormProvider {...form}>
        <FormAmount
          name="amount"
          label="Ask for an amount"
          currency={economy}
          helper="Optional. Adds the amount to the QR code."
        />
      </FormProvider>
      <Card className="flex-row items-center">
        <View className="shrink grow gap-1">
          <Text variant="label">Your public key</Text>
          <Text variant="mono-sm" selectable testID="public-key">
            {key}
          </Text>
        </View>
        <IconButton icon="copy" label="Copy key" onPress={() => copy(key, 'Public key copied', 'ok')} />
      </Card>
    </Screen>
  );
}

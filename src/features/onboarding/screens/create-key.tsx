import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { faceIdOn } from '@/shared/keys';
import { fingerprint } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Card, Glass, AppIcon, Notice, Screen, Skeleton, SwitchRow, Text } from '@/shared/ui';
import { useBiometricName, useCreatedKey, useFaceIdSwitch } from '../queries/onboarding';

export function CreateKeyScreen() {
  const key = useCreatedKey();
  const face = useBiometricName();
  const toast = useToast((s) => s.show);
  const change = useFaceIdSwitch();
  const [on, setOn] = useState(faceIdOn);
  const passcodeOnly = face === 'your passcode';

  const flip = (next: boolean) => {
    setOn(next);
    change.mutate(next, {
      onSuccess: () =>
        next
          ? toast(`${face} on · every signature asks for it`, 'info')
          : toast(`${face} off · signing will ask for your passcode`, 'warn'),
      onError: (e) => {
        setOn(!next);
        toast(errorText(e), 'err');
      },
    });
  };

  return (
    <Screen
      title="Create your key"
      subtitle="Step 1 of 2"
      back
      footer={
        key.isError ? (
          <ActionButton label="Try again" onPress={() => void key.refetch()} loading={key.isFetching} />
        ) : (
          <ActionButton
            label="Continue to backup"
            disabled={!key.data}
            onPress={() => router.push('/backup')}
          />
        )
      }
    >
      <View className="items-center gap-3 py-4">
        <View className="size-24 items-center justify-center rounded-full bg-accent-soft">
          <AppIcon name="key" size={42} color="accent" />
        </View>
        <Text variant="title" align="center">
          {key.data ? 'Key created' : key.isError ? 'No key yet' : 'Making your key'}
        </Text>
        <Text variant="sub" align="center" className="max-w-xs">
          One key for every economy you join. Made on this phone just now; it only leaves inside your
          encrypted backup.
        </Text>
      </View>
      {key.isError ? (
        <Notice tone="warn" icon="lock" title="This phone can't keep a key safe yet">
          {errorText(key.error)}
        </Notice>
      ) : (
        <>
          <Card className="gap-1.5">
            <Text variant="label">Your fingerprint</Text>
            {key.data ? (
              <Text variant="mono-lg" className="text-heading" testID="fingerprint">
                {fingerprint(key.data)}
              </Text>
            ) : (
              <Skeleton className="h-6 w-40" />
            )}
            <Text variant="small">A short way to recognise your key. Others see it when you pay them.</Text>
          </Card>
          {passcodeOnly ? null : (
            <Glass>
              <SwitchRow
                icon="finger"
                title={`Unlock with ${face}`}
                subtitle="Needed before every signature"
                value={on}
                onChange={flip}
                disabled={!key.data || change.isPending}
              />
            </Glass>
          )}
        </>
      )}
    </Screen>
  );
}

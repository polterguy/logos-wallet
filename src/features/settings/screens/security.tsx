import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { biometricName, changeFaceId, faceIdOn } from '@/shared/keys';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Glass, ListCard, Notice, Row, Screen, SwitchRow, Text } from '@/shared/ui';

export function SecurityScreen() {
  const name =
    useQuery({ queryKey: ['biometric'], queryFn: biometricName, staleTime: Infinity }).data ?? 'Face ID';
  const [on, setOn] = useState(faceIdOn);
  const change = useMutation({ mutationFn: changeFaceId });
  const toast = useToast((s) => s.show);
  const passcodeOnly = name === 'your passcode';
  const flip = (next: boolean) => {
    setOn(next);
    change.mutate(next, {
      onSuccess: () =>
        next
          ? toast(`${name} on · every signature asks for it`, 'info')
          : toast(`${name} off · signing will ask for your passcode`, 'warn'),
      onError: (e) => {
        setOn(!next);
        toast(errorText(e), 'err');
      },
    });
  };
  return (
    <Screen title="Security" back tabBar={false}>
      {passcodeOnly ? (
        <Notice tone="info" icon="lock">
          This phone has no face or fingerprint set up, so it asks for your passcode.
        </Notice>
      ) : (
        <Glass>
          <SwitchRow
            icon="finger"
            title={`Sign with ${name}`}
            subtitle={on ? 'Your passcode works if it fails' : 'Signing asks for your passcode'}
            value={on}
            onChange={flip}
            disabled={change.isPending}
          />
        </Glass>
      )}
      <ListCard>
        <Row icon="lock" title="App lock" subtitle="When you open the app, and after 5 minutes away" />
        <Row
          icon="key"
          title="Where your key lives"
          subtitle="In this phone’s secure storage. The phone, not the app, checks it’s you each time it is used"
        />
        <Row
          icon="shield"
          title="Adding a face or a finger"
          subtitle="Your key stays. It is not tied to the ones registered today"
        />
      </ListCard>
      <ActionButton
        icon="lock"
        label="Lock the app now"
        variant="secondary"
        onPress={() => useSession.getState().setUnlocked(false)}
      />
      <Text variant="small">
        Changing this reads each key once and saves it again, so your phone asks you to confirm.
      </Text>
    </Screen>
  );
}

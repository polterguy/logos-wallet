import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { useSession } from '@/shared/stores/session';
import { ListCard, Notice, Row, Screen } from '@/shared/ui';

export function AboutScreen() {
  const operator = useSession((s) => s.operator);
  return (
    <Screen title="About" back tabBar={false}>
      <ListCard>
        <Row
          icon="info"
          title="Logos Wallet"
          subtitle={`Version ${Constants.expoConfig?.version ?? ''} · open source`}
        />
        <Row
          icon="hash"
          title="LOGOS protocol"
          subtitle="Version 1 · ES256 signatures, checked on this phone"
        />
        <Row
          icon="link"
          title="Protocol and source"
          subtitle="github.com/polterguy/logos"
          onPress={() => void Linking.openURL('https://github.com/polterguy/logos')}
        />
        <Row
          icon="lock"
          title="Privacy policy"
          subtitle="What the app stores and sends"
          onPress={() =>
            void Linking.openURL('https://github.com/polterguy/logos-wallet/blob/main/docs/privacy-policy.md')
          }
        />
      </ListCard>
      <Notice tone="accent" icon="shield">
        The app talks only to the servers of the economies you add. It has no accounts, no tracking and no
        servers of its own.
      </Notice>
      {operator ? null : (
        <ListCard>
          <Row
            icon="server"
            title="Run a LOGOS server?"
            subtitle="Sign in with your Magic login"
            onPress={() => router.push('/operator/sign-in')}
          />
        </ListCard>
      )}
    </Screen>
  );
}

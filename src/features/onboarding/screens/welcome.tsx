import { router } from 'expo-router';
import { View } from 'react-native';
import { ActionButton, ListCard, Row, Screen, Text } from '@/shared/ui';
import { Logo } from '@/shared/ui/blocks/logo';

export function WelcomeScreen() {
  return (
    <Screen
      testID="welcome"
      footer={
        <>
          <ActionButton label="Create a new wallet" onPress={() => router.push('/create-key')} />
          <ActionButton
            label="Restore from a backup"
            variant="secondary"
            onPress={() => router.push('/restore')}
          />
        </>
      }
    >
      <View className="gap-4 pb-2 pt-16">
        <Logo />
        <Text variant="display" accessibilityRole="header" className="text-hero">
          Money your community runs.
        </Text>
        <Text tone="ink2">
          Hold, send and trade the currencies of the communities you belong to. Your keys stay on this phone;
          no server can spend your money.
        </Text>
      </View>
      <ListCard>
        <Row
          icon="key"
          iconColor="accent"
          title="Your keys, your money"
          subtitle="Every transfer is signed on this phone"
        />
        <Row
          icon="users"
          iconColor="accent"
          title="One elder, one vote"
          subtitle="New money needs a majority of elders"
        />
        <Row
          icon="shield"
          iconColor="accent"
          title="Nothing hidden"
          subtitle="Your phone checks the whole ledger"
        />
      </ListCard>
    </Screen>
  );
}

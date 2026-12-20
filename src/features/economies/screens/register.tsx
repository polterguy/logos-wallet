import { useCurrentEconomy } from '@/shared/db/hooks';
import { fingerprint, hostOf } from '@/shared/lib/format';
import { buildRegister, useMyWallet } from '@/shared/sync';
import { ActionButton, EmptyState, goBack, ListCard, Notice, Row, Screen, Text } from '@/shared/ui';
import { RegisterButton } from '../components/register-button';

export function RegisterScreen() {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  if (!economy)
    return (
      <Screen title="Register wallet" back>
        <EmptyState icon="user" title="Add an economy first" />
      </Screen>
    );
  return (
    <Screen
      title="Register wallet"
      subtitle={economy.name}
      back
      footer={
        mine.registered ? (
          <ActionButton label="Back to wallet" onPress={goBack} />
        ) : (
          <RegisterButton economy={economy} />
        )
      }
    >
      <Text tone="ink2">{`Registering writes your public key into ${economy.name}'s ledger. After that, anyone there can pay you in ${economy.symbol}.`}</Text>
      <ListCard>
        <Row icon="key" title="Your key" subtitle={fingerprint(buildRegister(economy.id).fields.key)} mono />
        <Row icon="server" title="Home server" subtitle={hostOf(economy.home)} />
        <Row icon="wallet" title="Cost" subtitle="None" />
      </ListCard>
      <Notice tone="accent" icon="shield">
        The ledger is public: anyone can see this key, its balance and its transfers. Your name never goes in.
      </Notice>
    </Screen>
  );
}

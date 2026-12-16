import { router } from 'expo-router';
import { getEconomy } from '@/shared/db/economies';
import { useEconomyStore } from '@/shared/stores/economy';
import { LinkButton, Notice } from '@/shared/ui';

export function RegisterPrompt({ economyId }: { economyId: string }) {
  const select = useEconomyStore((s) => s.select);
  const name = getEconomy(economyId)?.name ?? 'this economy';
  return (
    <Notice
      tone="warn"
      icon="user"
      title={`Register in ${name} first`}
      action={
        <LinkButton
          label="Register"
          onPress={() => {
            select(economyId);
            router.push('/wallet/register');
          }}
        />
      }
    >
      A trade needs your wallet in both economies.
    </Notice>
  );
}

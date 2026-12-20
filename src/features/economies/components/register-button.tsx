import { useState } from 'react';
import { useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { fingerprint } from '@/shared/lib/format';
import { withXp } from '@/shared/lib/progress';
import { useToast } from '@/shared/stores/toast';
import { buildRegister } from '@/shared/sync';
import { ActionButton, SignSheet } from '@/shared/ui';
import { useRegister } from '../queries/economies';

/** "Register my wallet here", with its sign sheet and the toast. */
export function RegisterButton({ economy }: { economy: EconomyRow }) {
  const [open, setOpen] = useState(false);
  const toast = useToast((s) => s.show);
  const online = useOnline((s) => s.online);
  const register = useRegister();
  const built = buildRegister(economy.id);
  return (
    <>
      <ActionButton
        label="Register my wallet here"
        onPress={() =>
          online ? setOpen(true) : toast(`You're offline. Registering needs ${economy.name}'s server.`, 'err')
        }
      />
      <SignSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Register your wallet"
        intro={`Your public key joins ${economy.name}'s ledger, so people there can pay you. It costs nothing.`}
        rows={[
          { icon: 'key', title: 'Your key', subtitle: fingerprint(built.fields.key), mono: true },
          { icon: 'server', title: 'Economy', subtitle: `${economy.name} · home server confirmed` },
        ]}
        payload={built.payload}
        onConfirm={async () => {
          const r = await register.mutateAsync(economy);
          setOpen(false);
          toast(withXp(`Registered in ${economy.name} · you can receive ${economy.symbol} now`, r.xp));
        }}
      />
    </>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { useCurrentEconomy } from '@/shared/db/hooks';
import type { EconomyRow } from '@/shared/db/economies';
import { fingerprint } from '@/shared/lib/format';
import { withXp } from '@/shared/lib/progress';
import { shortDay } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { useMyWallet } from '@/shared/sync';
import {
  ActionButton,
  Card,
  StatusBadge,
  EmptyState,
  Glass,
  Notice,
  Screen,
  Sheet,
  Skeleton,
  SwitchRow,
  Text,
} from '@/shared/ui';
import { autoSign, setAutoSign, useDelegate, useReplaceDelegate, useRevokeDelegate } from '../queries/elder';

export function DelegateScreen() {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  if (!economy || !mine.registered)
    return (
      <Screen title="Delegate key" back>
        <EmptyState icon="key" title="Register in an economy first" />
      </Screen>
    );
  return <Delegate economy={economy} />;
}

function Delegate({ economy }: { economy: EconomyRow }) {
  const q = useDelegate(economy);
  const replace = useReplaceDelegate(economy);
  const revoke = useRevokeDelegate(economy);
  const toast = useToast((s) => s.show);
  const [auto, setAuto] = useState(() => autoSign(economy.id));
  const [asking, setAsking] = useState<'replace' | 'revoke'>();
  const d = q.data;
  const make = () =>
    replace.mutate(undefined, {
      onSuccess: (r) => {
        setAsking(undefined);
        toast(withXp('New delegate key made · signed with your main key', r.xp));
      },
      onError: (e) => toast(errorText(e), 'err'),
    });
  const flip = (on: boolean) => {
    setAutoSign(economy.id, on);
    setAuto(on);
    toast(
      on
        ? 'Checkpoints this phone computes itself will be signed with the delegate key'
        : 'You will approve each checkpoint yourself',
      on ? 'info' : 'warn',
    );
  };
  return (
    <Screen
      title="Delegate key"
      subtitle={`Elder tools · ${economy.name}`}
      back
      tabBar={false}
      onRefresh={() => q.refetch()}
    >
      <Text tone="ink2">
        A second key that can only sign checkpoints and squashes. It can’t send money, propose or vote.
      </Text>
      {q.isError ? (
        <Notice tone="warn" icon="alert">
          {errorText(q.error)}
        </Notice>
      ) : null}
      <Card className="gap-1.5">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="label">Current delegate</Text>
          {d?.current ? (
            <StatusBadge tone={d.here ? 'accent' : 'warn'} label={d.here ? 'Active' : 'On another phone'} />
          ) : null}
        </View>
        {!d ? (
          <Skeleton className="h-6 w-40" />
        ) : d.current ? (
          <>
            <Text variant="mono-lg" className="text-heading">
              {fingerprint(d.current)}
            </Text>
            <Text variant="small">{`${d.here ? `Made on this phone${d.madeAt ? ` on ${shortDay(d.madeAt)}` : ''}` : 'This phone doesn’t hold its private key'} · delegation nonce ${d.nonce}`}</Text>
          </>
        ) : (
          <Text variant="sub">None yet. Checkpoints are signed with your main key.</Text>
        )}
      </Card>
      {d?.here ? (
        <Glass>
          <SwitchRow
            title="Sign checkpoints automatically"
            subtitle="Only after this phone gets the same hashes"
            value={auto}
            onChange={flip}
          />
        </Glass>
      ) : null}
      <Notice tone="warn" icon="alert">
        Keep it as safe as your main key: a majority of delegate keys can sign a checkpoint a restore accepts.
        It goes into your backup.
      </Notice>
      {d?.current ? (
        <>
          <ActionButton
            label="Replace with a new delegate"
            icon="refresh"
            variant="secondary"
            onPress={() => setAsking('replace')}
          />
          <ActionButton label="Revoke delegate" variant="destructive" onPress={() => setAsking('revoke')} />
        </>
      ) : d ? (
        <ActionButton label="Make a delegate key" icon="key" loading={replace.isPending} onPress={make} />
      ) : null}
      <Sheet
        open={!!asking}
        onClose={() => setAsking(undefined)}
        title={asking === 'revoke' ? 'Revoke the delegate?' : 'Replace the delegate?'}
      >
        <Text tone="ink2">
          {asking === 'revoke'
            ? 'It stops working at once, here and anywhere else. Signatures it already made stay valid.'
            : 'The new key takes over at once, and the old one stops working.'}
        </Text>
        {asking === 'revoke' ? (
          <ActionButton
            label="Revoke delegate"
            variant="destructive"
            loading={revoke.isPending}
            onPress={() =>
              revoke.mutate(undefined, {
                onSuccess: () => {
                  setAsking(undefined);
                  setAuto(false);
                  toast('Delegate revoked · signed with your main key', 'warn');
                },
                onError: (e) => toast(errorText(e), 'err'),
              })
            }
          />
        ) : (
          <ActionButton label="Replace it" icon="finger" loading={replace.isPending} onPress={make} />
        )}
        <ActionButton label="Cancel" variant="secondary" onPress={() => setAsking(undefined)} />
      </Sheet>
    </Screen>
  );
}

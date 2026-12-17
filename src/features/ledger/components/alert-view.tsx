import { zodResolver } from '@hookform/resolvers/zod';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';
import { isServerUrl } from '@/core';
import { errorText } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { FormInput } from '@/shared/forms';
import { hostOf } from '@/shared/lib/format';
import { shareText } from '@/shared/lib/share';
import { dateTime } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import type { AlertDetail } from '@/shared/sync';
import {
  ActionButton,
  Card,
  CheckLine,
  Glass,
  AppIcon,
  IconButton,
  ListCard,
  Notice,
  Row,
  Screen,
  Sheet,
  Text,
} from '@/shared/ui';
import { useAskReplica } from '../queries/ledger';
import { spacedHash } from '../lib/words';

const isHash = (v: string | undefined): v is string => /^[0-9a-f]{64}$/.test(v ?? '');
const replicaSchema = z.object({
  server: z
    .string()
    .trim()
    .transform((s) => s.replace(/\/+$/, ''))
    .refine(isServerUrl, 'Enter the https address of the other server'),
});
const ANSWERS = {
  yours: ['ok', 'It has the entry you accepted. The home server is the one that changed.'],
  theirs: ['warn', 'It has the same entry as the home server. Ask the elders what happened.'],
  neither: ['warn', 'It has a third version of this entry. Ask the elders what happened.'],
  missing: ['info', 'It doesn’t have this entry.'],
} as const;

/** The Verify alert: what was expected, what the server shows, and what to do (frontend.md 7.3, step 5). */
export function AlertView({ economy, onCheckAgain }: { economy: EconomyRow; onCheckAgain: () => void }) {
  const a = JSON.parse(economy.alert ?? '{}') as Partial<AlertDetail>;
  const toast = useToast((s) => s.show);
  const [shared, setShared] = useState(false);
  const [asking, setAsking] = useState(false);
  const ask = useAskReplica();
  const form = useForm({ resolver: zodResolver(replicaSchema), defaultValues: { server: '' } });
  const copy = (v?: string) => v && void Clipboard.setStringAsync(v).then(() => toast('Hash copied', 'info'));

  const share = async () => {
    const evidence = {
      economy: economy.id,
      name: economy.name,
      accepted: {
        entry: economy.head_seq,
        ledger_hash: economy.head_hash,
        state_hash: economy.state_hash,
        verified_at: economy.verified_at,
      },
      alert: a,
    };
    if (!(await shareText(JSON.stringify(evidence, null, 1), `Evidence about ${economy.name}`)))
      return toast('Not shared · the share sheet was closed', 'warn');
    setShared(true);
    toast('Evidence shared · send it to the elders');
  };
  const answer = ask.data && ANSWERS[ask.data];
  return (
    <Screen
      testID="verify-alert"
      title="Ledger warning"
      subtitle={economy.name}
      back
      right={<IconButton icon="refresh" label="Check again" onPress={onCheckAgain} />}
      footer={
        <>
          {shared ? (
            <ActionButton label="Open the live ledger" onPress={() => router.dismissTo('/ledger')} />
          ) : (
            <ActionButton icon="link" label="Share evidence with the elders" onPress={() => void share()} />
          )}
          {a.entry && isHash(a.expected) ? (
            <ActionButton
              icon="server"
              label="Check against a replica"
              variant="secondary"
              onPress={() => setAsking(true)}
            />
          ) : null}
        </>
      }
    >
      <Glass className="items-center gap-3 border-danger px-4 py-5" accessibilityRole="alert">
        <View className="size-18 items-center justify-center rounded-full bg-danger-soft">
          <AppIcon name="alert" size={32} color="danger" />
        </View>
        <Text variant="title" align="center">
          This server’s history changed
        </Text>
        <Text variant="sub" align="center">
          The app stopped and sent nothing. Your keys and balances on this phone are safe.
        </Text>
      </Glass>
      <Card className="gap-3">
        {a.matchesTo ? (
          <CheckLine ok>{`Entries 0 to ${a.matchesTo} match what you accepted`}</CheckLine>
        ) : null}
        <CheckLine ok={false}>{a.reason ?? 'The ledger did not check out.'}</CheckLine>
        {a.entry && a.entry !== economy.head_seq ? (
          <CheckLine ok={false}>{`You had accepted everything up to entry ${economy.head_seq}`}</CheckLine>
        ) : null}
      </Card>
      <ListCard>
        {a.expected ? (
          <Row
            icon="hash"
            title="You accepted"
            subtitle={`${a.entry ? `entry ${a.entry} · ` : ''}${isHash(a.expected) ? spacedHash(a.expected) : a.expected}`}
            mono
            onPress={() => copy(a.expected)}
          />
        ) : null}
        {a.shown ? (
          <Row
            icon="server"
            iconColor="danger"
            title="Server now shows"
            subtitle={`${a.entry ? `entry ${a.entry} · ` : ''}${isHash(a.shown) ? spacedHash(a.shown) : a.shown}`}
            mono
            onPress={() => copy(a.shown)}
          />
        ) : null}
        {a.server ? (
          <Row
            icon="server"
            title={hostOf(a.server)}
            subtitle={a.at ? `Seen ${dateTime(a.at)}` : undefined}
          />
        ) : null}
      </ListCard>
      <Text variant="sub">
        Tell the elders. They can compare with a replica, or move the economy to another server.
      </Text>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Check against a replica">
        <Text variant="sub">{`A replica is another server that keeps a copy of ${economy.name}. Ask an elder for its address. The app only reads from it.`}</Text>
        <FormProvider {...form}>
          <FormInput name="server" label="Replica" required mono keyboardType="url" placeholder="https://" />
        </FormProvider>
        {answer ? (
          <Notice tone={answer[0] === 'ok' ? 'up' : answer[0]} icon={answer[0] === 'ok' ? 'check' : 'alert'}>
            {answer[1]}
          </Notice>
        ) : null}
        <ActionButton
          label="Compare"
          loading={ask.isPending}
          onPress={() =>
            void form.handleSubmit((v) =>
              ask
                .mutateAsync({
                  id: economy.id,
                  server: v.server,
                  entry: a.entry ?? '0',
                  accepted: a.expected ?? '',
                  shown: a.shown ?? '',
                })
                .then(
                  () => undefined,
                  (e: unknown) => toast(errorText(e), 'err'),
                ),
            )()
          }
        />
      </Sheet>
    </Screen>
  );
}

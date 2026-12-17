import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { FormInput } from '@/shared/forms';
import { hostOf, money, plural } from '@/shared/lib/format';
import { parseLink } from '@/shared/lib/links';
import { useToast } from '@/shared/stores/toast';
import { useMyWallet, type SyncProgress } from '@/shared/sync';
import {
  ActionButton,
  Card,
  CheckLine,
  StatusBadge,
  AppIcon,
  Notice,
  Pressable,
  QrScanner,
  Screen,
  SyncSteps,
  Text,
  ValueRow,
} from '@/shared/ui';
import { RegisterButton } from '../components/register-button';
import { useAddEconomy, useFindEconomy } from '../queries/economies';
import { addEconomySchema, type AddEconomyForm } from '../schemas/economies';

/** Adding is always by id: the server has to prove it serves that economy (frontend.md 7.1). */
export function AddEconomyScreen({ id, server }: { id?: string; server?: string }) {
  const form = useForm<AddEconomyForm>({
    resolver: zodResolver(addEconomySchema),
    defaultValues: { id: id ?? '', server: server ?? '' },
  });
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<SyncProgress>();
  const toast = useToast((s) => s.show);
  const find = useFindEconomy();
  const add = useAddEconomy(setProgress);
  const found = find.data;
  const added = add.data?.economy;
  const mine = useMyWallet(added?.id);

  const check = form.handleSubmit((v) =>
    find.mutateAsync(v).then(
      () => undefined,
      (e: unknown) => toast(errorText(e), 'err'),
    ),
  );
  // A link that opened this screen goes straight to the check.
  useEffect(() => {
    if (id && server) void check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const join = () =>
    found &&
    add.mutate(
      { found, asked: found.asked },
      {
        onError: (e) => toast(errorText(e), 'err'),
        onSuccess: (r) => toast(`${r.economy.name} added · ${plural(r.added, 'entry', 'entries')} verified`),
      },
    );

  const onScan = (text: string) => {
    const link = parseLink(text);
    if (link?.kind !== 'economy') {
      toast("That isn't an economy's code", 'err');
      return false;
    }
    form.reset({ id: link.id, server: link.server });
    find.reset();
    void check();
    return true;
  };

  const footer = added ? (
    mine.registered ? (
      <ActionButton label={`Open ${added.name}`} onPress={() => router.dismissTo('/wallet')} />
    ) : (
      <RegisterButton economy={added} />
    )
  ) : found ? (
    <>
      <ActionButton label={`Add ${found.genesis.name}`} loading={add.isPending} onPress={() => void join()} />
      <ActionButton
        label="Not this one"
        variant="secondary"
        disabled={add.isPending}
        onPress={() => find.reset()}
      />
    </>
  ) : (
    <ActionButton label="Check this economy" loading={find.isPending} onPress={() => void check()} />
  );

  if (add.isPending && progress)
    return (
      <Screen title="Verifying" subtitle={found?.genesis.name} footer={footer}>
        <SyncSteps progress={progress} message="Your phone checks every entry since the first one." />
      </Screen>
    );

  return (
    <Screen title="Add an economy" back footer={footer}>
      {found ? null : (
        <>
          <Pressable accessibilityLabel="Scan the economy's QR code" onPress={() => setScanning(true)}>
            <Card className="items-center gap-3 py-10">
              <AppIcon name="scan" size={36} color="accent" />
              <Text variant="strong">Scan the economy’s QR code</Text>
            </Card>
          </Pressable>
          <Text variant="sub" align="center">
            or enter it
          </Text>
          <FormProvider {...form}>
            <FormInput
              name="id"
              label="Economy id"
              required
              mono
              helper="64 characters. Get it from someone you trust, not from a name or a website."
            />
            <FormInput name="server" label="Server" required mono keyboardType="url" placeholder="https://" />
          </FormProvider>
        </>
      )}
      {found ? (
        <Card>
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text variant="heading">{`${found.genesis.name} · ${found.genesis.symbol}`}</Text>
            {added ? <StatusBadge icon="shield" label="Checked" /> : null}
          </View>
          <CheckLine ok>Genesis hashes to this id</CheckLine>
          <CheckLine ok={!found.elsewhere}>
            {found.elsewhere
              ? `${hostOf(found.asked)} is not the economy's home`
              : "This server is the economy's home"}
          </CheckLine>
          {added ? (
            <CheckLine
              ok
            >{`${plural(add.data?.added ?? 0, 'entry', 'entries')} replayed, state hash matches`}</CheckLine>
          ) : null}
          <View className="gap-1 pt-1">
            <ValueRow
              label="Currency"
              mono={false}
              value={`${found.genesis.currency} (${found.genesis.symbol})`}
            />
            <ValueRow
              label="Supply"
              value={money(found.info.supply, {
                symbol: found.genesis.symbol,
                precision: Number(found.genesis.precision),
              })}
            />
            <ValueRow label="Elders" value={found.info.elders} />
            <ValueRow label="Wallets" value={found.info.wallets} />
            <ValueRow label="Home" mono={false} value={hostOf(found.home)} />
          </View>
        </Card>
      ) : null}
      {found?.elsewhere && !added ? (
        <Notice
          tone="warn"
          icon="server"
          title="This server isn’t the home"
        >{`The app will read from and write to ${hostOf(found.home)} instead.`}</Notice>
      ) : null}
      <QrScanner open={scanning} title="Scan an economy" onClose={() => setScanning(false)} onScan={onScan} />
    </Screen>
  );
}

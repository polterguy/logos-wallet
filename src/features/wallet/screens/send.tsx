import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { formatAmount } from '@/core';
import { errorText } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { useCurrentEconomy, useNames } from '@/shared/db/hooks';
import { FormAmount, FormKey, tryParse } from '@/shared/forms';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import { useFollow, useMyWallet } from '@/shared/sync';
import { ActionButton, Card, ChipPicker, EmptyState, Screen, SignSheet, ValueRow } from '@/shared/ui';
import { reviewOf } from '../lib/review';
import { showNotSent, showSent } from '../lib/outcome';
import { usualTransfer } from '../lib/portfolio';
import { useHistory, usePrepareTransfer, useTransfer } from '../queries/wallet';
import { sendSchema, type SendForm } from '../schemas/wallet';

const QUICK = ['10', '25', '50', '250'];

export function SendScreen({ to, amount, switcher }: { to?: string; amount?: string; switcher?: ReactNode }) {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  if (!economy || !mine.registered)
    return (
      <Screen title="Send" back>
        {switcher}
        <EmptyState
          icon="send"
          title="Register first"
          action={<ActionButton label="See your economies" onPress={() => router.push('/economies')} />}
        >
          Your wallet has to be in an economy before it can send there.
        </EmptyState>
      </Screen>
    );
  return (
    <SendFormScreen
      key={economy.id}
      economy={economy}
      balance={mine.balance}
      to={to}
      amount={amount}
      switcher={switcher}
    />
  );
}

function SendFormScreen({
  economy,
  balance,
  to = '',
  amount = '',
  switcher,
}: {
  economy: EconomyRow;
  balance: bigint;
  to?: string;
  amount?: string;
  switcher?: ReactNode;
}) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  useFollow(economy);
  const history = useHistory(economy).data;
  const prepare = usePrepareTransfer();
  const transfer = useTransfer();
  const [open, setOpen] = useState(false);
  const form = useForm<SendForm>({
    resolver: zodResolver(sendSchema(economy, balance, names.me)),
    defaultValues: { to, amount: amount ? formatAmount(amount, economy.precision).replace(/,/g, '') : '' },
  });
  const typed = useWatch({ control: form.control, name: 'amount' });
  const units = tryParse(typed, economy.precision);
  const usual = usualTransfer((history ?? []).filter((h) => h.kind === 'sent').map((h) => -h.change));
  const over = units !== undefined && units > balance;
  const warning = over
    ? `More than your ${money(balance, economy)}.`
    : usual && units && units >= usual * 10n
      ? `About ${units / usual} times your usual transfer. Check the amount.`
      : undefined;

  // The resolver turns typed text into units, so the submitted amount is already a payload amount.
  const review = form.handleSubmit(async (v) => {
    try {
      await prepare.mutateAsync({ economy, recipient: v.to, amount: v.amount });
      setOpen(true);
    } catch (e) {
      toast(errorText(e), 'err');
    }
  });
  const ready = prepare.data;

  return (
    <Screen
      title={`Send ${economy.symbol}`}
      subtitle={`From your ${economy.name} wallet`}
      back
      footer={
        <ActionButton label="Review" loading={form.formState.isSubmitting} onPress={() => void review()} />
      }
    >
      {switcher}
      <FormProvider {...form}>
        <FormKey
          name="to"
          label="To"
          required
          exclude={names.me}
          helper="Paste a key, scan a QR code, or pick a contact."
        />
        <FormAmount name="amount" label="Amount" required big currency={economy} warning={warning} />
      </FormProvider>
      <ChipPicker
        label="Quick amounts"
        options={QUICK.map((q) => ({ value: q, label: q }))}
        value={QUICK.find((q) => units !== undefined && tryParse(q, economy.precision) === units)}
        onChange={(q) => form.setValue('amount', q, { shouldDirty: true, shouldValidate: true })}
      />
      <Card>
        <ValueRow label="Available" value={money(balance, economy)} />
        <ValueRow
          label="After sending"
          value={units !== undefined && !over ? money(balance - units, economy) : '—'}
        />
        <ValueRow label="Fee" value="None" mono={false} />
      </Card>
      {ready ? (
        <SignSheet
          open={open}
          onClose={() => setOpen(false)}
          {...reviewOf(ready.built, economy, names.of(ready.built.fields.recipient))}
          onConfirm={async () => {
            const r = await transfer.mutateAsync({
              built: ready.built,
              economy,
              prompt: `Send ${money(ready.built.fields.amount, economy)}`,
            });
            setOpen(false);
            showSent(r);
          }}
          onError={(e) => {
            setOpen(false);
            showNotSent(e, { economy, to: ready.built.fields.recipient, amount: ready.built.fields.amount });
          }}
        />
      ) : null}
    </Screen>
  );
}

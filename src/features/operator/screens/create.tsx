import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { formatAmount } from '@/core';
import { FormAmount, FormInput, FormSelect } from '@/shared/forms';
import { hostOf } from '@/shared/lib/format';
import { withXp } from '@/shared/lib/progress';
import { useEconomyStore } from '@/shared/stores/economy';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, EmptyState, Notice, Screen, SignSheet } from '@/shared/ui';
import { buildGenesis, useCreateEconomy } from '../queries/operator';
import { genesisSchema, type GenesisForm } from '../schemas/operator';

export function CreateEconomyScreen() {
  const server = useSession((s) => s.operator?.server);
  const create = useCreateEconomy();
  const toast = useToast((s) => s.show);
  const select = useEconomyStore((s) => s.select);
  const [built, setBuilt] = useState<ReturnType<typeof buildGenesis>>();
  const [open, setOpen] = useState(false);
  const form = useForm<GenesisForm>({
    resolver: zodResolver(genesisSchema),
    defaultValues: { name: '', currency: '', symbol: '', precision: '2', supply: '' },
  });
  const [symbol, precision] = useWatch({ control: form.control, name: ['symbol', 'precision'] });
  const done = create.data;
  if (!server)
    return (
      <Screen title="Create an economy" back>
        <EmptyState icon="server" title="Sign in to Magic first" />
      </Screen>
    );
  const review = form.handleSubmit((v) => {
    setBuilt(buildGenesis(v, server));
    setOpen(true);
  });
  const f = built?.fields;
  return (
    <Screen
      title="Create an economy"
      subtitle={hostOf(server)}
      back
      footer={
        done ? (
          <ActionButton
            label={`Open ${done.economy.name}`}
            onPress={() => {
              select(done.economy.id);
              router.dismissTo('/wallet');
            }}
          />
        ) : (
          <ActionButton icon="pen" label="Review and sign" onPress={() => void review()} />
        )
      }
    >
      <Notice tone="warn" icon="alert" title="This can’t be changed later">
        The name, currency and decimals are fixed for good. You become its founder and its only elder, with
        the whole first supply.
      </Notice>
      <FormProvider {...form}>
        <FormInput name="name" label="Name" required autoCapitalize="words" placeholder="Harbor Market" />
        <FormInput
          name="currency"
          label="Currency"
          required
          autoCapitalize="words"
          placeholder="Harbor Coin"
        />
        <FormInput
          name="symbol"
          label="Symbol"
          required
          autoCapitalize="characters"
          placeholder="HBR"
          helper="Up to 8 letters and digits."
        />
        <FormSelect
          name="precision"
          label="Decimals"
          required
          options={['0', '2', '4', '6', '8'].map((v) => ({ value: v, label: v }))}
        />
        <FormAmount
          name="supply"
          label="First supply"
          required
          currency={{ symbol: symbol || 'units', precision: Number(precision) }}
          helper="More can only be made later by a vote of the elders."
        />
      </FormProvider>
      {f ? (
        <SignSheet
          open={open}
          onClose={() => setOpen(false)}
          title="Found this economy"
          intro={`${f.name} starts with`}
          amount={{ value: formatAmount(f.initial_supply, Number(f.precision)), symbol: f.symbol }}
          rows={[
            { icon: 'user', title: 'Founder and first elder', subtitle: 'You' },
            {
              icon: 'wallet',
              title: 'Currency',
              subtitle: `${f.currency} (${f.symbol}), ${f.precision} decimals`,
            },
            { icon: 'server', title: 'Home server', subtitle: hostOf(f.server) },
          ]}
          note="Your key signs this, not the Magic login. The server only gets to store it."
          payload={built.payload}
          onConfirm={async () => {
            const r = await create.mutateAsync(built);
            setOpen(false);
            toast(withXp(`${r.economy.name} created`, r.xp));
          }}
        />
      ) : null}
    </Screen>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import type { EconomyState } from '@/core';
import { errorText } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { useCurrentEconomy, useNames } from '@/shared/db/hooks';
import {
  DAY,
  FormAmount,
  FormDateTime,
  FormInput,
  FormKey,
  FormSegmented,
  FormSelect,
  FormTextarea,
  PROPOSAL_PRESETS,
  tryParse,
} from '@/shared/forms';
import { percent, plural } from '@/shared/lib/format';
import { dateTime, now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { useVerifiedState } from '@/shared/sync';
import { ActionButton, EmptyState, Screen, SignSheet } from '@/shared/ui';
import { LABELS, titleOf, type ProposalType } from '../lib/proposal';
import { buildProposal, useFreshState, usePropose } from '../queries/governance';
import { proposalSchema, TYPES, type ProposalForm } from '../schemas/governance';

export function NewProposalScreen({ type }: { type?: ProposalForm['type'] }) {
  const economy = useCurrentEconomy();
  const state = useVerifiedState(economy?.id);
  if (!economy || !state)
    return (
      <Screen title="New proposal" back>
        <EmptyState icon="gov" title="Join an economy first" />
      </Screen>
    );
  return <Form key={economy.id} economy={economy} state={state} type={type} />;
}

function Form({
  economy,
  state,
  type = 'mint',
}: {
  economy: EconomyRow;
  state: EconomyState;
  type?: ProposalForm['type'];
}) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  const fresh = useFreshState();
  const propose = usePropose(economy);
  const [draft, setDraft] = useState<{ built: ReturnType<typeof buildProposal>; reason: string }>();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const form = useForm<ProposalForm>({
    resolver: zodResolver(proposalSchema(economy, state)) as never,
    defaultValues: {
      type,
      amount: '',
      recipient: '',
      elder: '',
      remove: '',
      server: '',
      reason: '',
      expires: now() + 7 * DAY,
    },
  });
  const [kind, amount] = useWatch({ control: form.control, name: ['type', 'amount'] });
  const units = tryParse(amount, economy.precision);
  const elders = [...state.elders];
  const left = elders.length - 1;

  const review = form.handleSubmit(async (v) => {
    try {
      await fresh.mutateAsync(economy.id);
      const built = buildProposal(economy, {
        type: v.type as ProposalType,
        amount: v.amount,
        recipient: v.recipient,
        elder: v.type === 'elder.remove' ? v.remove : v.elder,
        server: v.server,
        reason: v.reason,
        expires: v.expires,
      });
      setDraft({ built, reason: v.reason });
      setOpen(true);
    } catch (e) {
      toast(errorText(e), 'err');
    }
  });
  const f = draft?.built.fields;

  return (
    <Screen
      title="New proposal"
      subtitle={economy.name}
      back
      footer={
        done ? (
          <ActionButton
            label="Back to proposals"
            variant="secondary"
            onPress={() => router.dismissTo('/govern')}
          />
        ) : (
          <ActionButton
            icon="pen"
            label="Sign and propose"
            loading={form.formState.isSubmitting}
            onPress={() => void review()}
          />
        )
      }
    >
      <FormProvider {...form}>
        <FormSegmented name="type" label="Type" required options={[...TYPES]} />
        {kind === 'mint' ? (
          <>
            <FormAmount
              name="amount"
              label="Amount"
              required
              currency={economy}
              warning={units ? `Raises the supply by ${percent(units, state.supply)}.` : undefined}
            />
            <FormKey name="recipient" label="Recipient" required />
          </>
        ) : kind === 'elder.add' ? (
          <FormKey
            name="elder"
            label="New elder"
            required
            helper={`Their wallet must already be registered in ${economy.name}.`}
          />
        ) : kind === 'elder.remove' ? (
          <FormSelect
            name="remove"
            label="Elder to remove"
            required
            options={elders.map((k) => ({ value: k, label: names.of(k) }))}
            warning={
              left === 0
                ? 'The last elder can’t be removed.'
                : `Leaves ${plural(left, 'elder')}, so every proposal then needs ${Math.floor(left / 2) + 1} of them.`
            }
          />
        ) : (
          <FormInput
            name="server"
            label="New home server"
            required
            mono
            keyboardType="url"
            placeholder="https://"
            helper="Every wallet follows the move once it executes."
          />
        )}
        {kind === 'mint' ? (
          <FormTextarea
            name="reason"
            label="Reason"
            max={500}
            helper="Only its fingerprint goes on the ledger."
          />
        ) : null}
        <FormDateTime
          name="expires"
          label="Voting closes"
          required
          presets={PROPOSAL_PRESETS}
          step={DAY}
          min={3600}
          max={30 * DAY - 60}
          helper="Up to 30 days from now."
        />
      </FormProvider>
      {f && draft ? (
        <SignSheet
          open={open}
          onClose={() => setOpen(false)}
          intro={titleOf({ ...parseFields(f), id: draft.built.id }, economy, names.of)}
          rows={[
            {
              icon: LABELS[f.type as ProposalType].icon,
              title: 'Type',
              subtitle: LABELS[f.type as ProposalType].label,
            },
            { icon: 'server', title: 'Economy', subtitle: economy.name },
            {
              icon: 'gov',
              title: 'Needs',
              subtitle: `${Math.floor(state.elders.size / 2) + 1} of ${plural(state.elders.size, 'elder')} to vote yes`,
            },
            { icon: 'clock', title: 'Voting closes', subtitle: dateTime(Number(f.expires)) },
          ]}
          payload={draft.built.payload}
          onConfirm={async () => {
            await propose.mutateAsync(draft);
            setOpen(false);
            setDone(true);
            toast('Proposal signed and sent to the elders');
          }}
        />
      ) : null}
    </Screen>
  );
}

const parseFields = (f: Record<string, string>) => ({
  type: f.type as ProposalType,
  proposer: f.proposer,
  expires: Number(f.expires),
  eldersVersion: f.elders_version,
  amount: f.amount,
  recipient: f.recipient,
  elder: f.elder,
  server: f.server,
});

import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { errorText, LogosError } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { useEconomies, useNames } from '@/shared/db/hooks';
import { FormAmount, FormDateTime, FormKey, LOCK_PRESETS, tryParse } from '@/shared/forms';
import { backupState, SigningCancelledError } from '@/shared/keys';
import { formatRate, plural } from '@/shared/lib/format';
import { dateTime, now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import {
  convert,
  UnknownOutcomeError,
  useFollow,
  useMyWallet,
  usePairs,
  verifiedState,
  walletIn,
} from '@/shared/sync';
import { NameAvatar, ActionButton, EmptyState, LinkButton, Notice, Screen, SignSheet } from '@/shared/ui';
import { moneyOf } from '../components/deal-summary';
import { DealShare } from '../components/deal-share';
import { EconomyPick } from '../components/economy-pick';
import { dropDraft, type Draft } from '../lib/engine';
import { useLockFirst, usePendingMint, usePrepareDeal } from '../queries/exchange';
import { dealSchema, MAX_LOCK, MIN_LOCK, type DealForm } from '../schemas/exchange';

export function NewDealScreen({ give, get }: { give?: string; get?: string }) {
  const mine = (useEconomies().data ?? []).filter(
    (e) => e.status === 'ok' && walletIn(verifiedState(e.id)).registered,
  );
  const [chosen, setChosen] = useState<{ give?: string; get?: string }>({ give, get });
  const from = mine.find((e) => e.id === chosen.give) ?? mine.find((e) => e.id !== chosen.get);
  const to =
    mine.find((e) => e.id === chosen.get && e.id !== from?.id) ?? mine.find((e) => e.id !== from?.id);
  if (!from || !to)
    return (
      <Screen title="New deal" back>
        <EmptyState
          icon="swap"
          title="You need a wallet in two economies"
          action={<ActionButton label="See your economies" onPress={() => router.push('/economies')} />}
        >
          Register in both economies first. You lock in one and are paid in the other.
        </EmptyState>
      </Screen>
    );
  // Picking the other side's currency swaps the two.
  const pick = (side: 'give' | 'get') => (e: EconomyRow) =>
    setChosen(
      side === 'give'
        ? { give: e.id, get: e.id === to.id ? from.id : to.id }
        : { get: e.id, give: e.id === from.id ? to.id : from.id },
    );
  return (
    <Form
      key={from.id + to.id}
      give={from}
      get={to}
      options={mine}
      onGive={pick('give')}
      onGet={pick('get')}
    />
  );
}

function Form({
  give,
  get,
  options,
  onGive,
  onGet,
}: {
  give: EconomyRow;
  get: EconomyRow;
  options: EconomyRow[];
  onGive: (e: EconomyRow) => void;
  onGet: (e: EconomyRow) => void;
}) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  const wallet = useMyWallet(give.id);
  useFollow(give);
  const { pairs } = usePairs();
  const mint = usePendingMint(get.home);
  const prepare = usePrepareDeal();
  const lock = useLockFirst();
  const [draft, setDraft] = useState<Draft>();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const form = useForm<DealForm>({
    resolver: zodResolver(dealSchema(give, get, wallet.balance, names.me)),
    defaultValues: { giveAmount: '', getAmount: '', other: '', expires: now() + 6 * 3600 },
  });
  const [giveText, getText] = useWatch({ control: form.control, name: ['giveAmount', 'getAmount'] });
  const [giveUnits, getUnits] = [tryParse(giveText, give.precision), tryParse(getText, get.precision)];
  const pair = pairs.find((p) => [p.a.id, p.b.id].includes(give.id) && [p.a.id, p.b.id].includes(get.id));
  const usual = convert(10n ** BigInt(give.precision), give, get, pairs);
  const usualRate = usual === undefined ? undefined : Number(usual) / 10 ** get.precision;
  const rate =
    giveUnits && getUnits
      ? Number(getUnits) / 10 ** get.precision / (Number(giveUnits) / 10 ** give.precision)
      : undefined;
  const basis =
    usualRate && pair
      ? `median of ${plural(pair.trades.length, 'trade')} by ${plural(pair.wallets, 'wallet')} is ${formatRate(usualRate)}`
      : 'nobody has traded this pair yet';
  const off = rate && usualRate ? Math.abs(rate / usualRate - 1) : 0;
  const backup = backupState();

  const review = form.handleSubmit(async (v) => {
    try {
      setDraft(
        await prepare.mutateAsync({
          give,
          get,
          giveAmount: v.giveAmount,
          getAmount: v.getAmount,
          other: v.other,
          expires: v.expires,
        }),
      );
      setOpen(true);
    } catch (e) {
      toast(errorText(e), e instanceof SigningCancelledError ? 'info' : 'err');
    }
  });
  const close = () => {
    setOpen(false);
    if (draft && !done && !lock.isPending) dropDraft(draft);
  };
  const other = draft ? names.of(draft.deal.taker) : '';
  const trade = () => router.replace(`/exchange/trade/${draft?.deal.hashlock}`);

  if (done && draft)
    return (
      <Screen
        title="Deal made"
        subtitle={`${moneyOf(give.id, draft.deal.give_amount)} locked`}
        footer={<ActionButton label="View the trade" onPress={trade} />}
      >
        <Notice tone="accent" icon="lock" title={`Now send it to ${other}`}>
          {`They check your lock, then lock ${moneyOf(get.id, draft.deal.get_amount)} for you. If they don't by ${dateTime(Number(draft.deal.taker_expires_max))}, you get yours back.`}
        </Notice>
        <DealShare deal={draft.deal} name={other} />
      </Screen>
    );
  return (
    <Screen
      title="New deal"
      subtitle="You lock first and claim first"
      back
      footer={
        <ActionButton
          icon="lock"
          label={
            giveUnits
              ? `Create deal and lock ${moneyOf(give.id, giveUnits.toString())}`
              : 'Create deal and lock'
          }
          loading={form.formState.isSubmitting}
          onPress={() => void review()}
        />
      }
    >
      <FormProvider {...form}>
        <FormAmount
          name="giveAmount"
          label="You give"
          required
          big
          currency={give}
          left={<NameAvatar name={give.name} id={give.id} size="sm" />}
          right={<EconomyPick title="What do you give?" value={give} options={options} onChange={onGive} />}
          helper={`You have ${moneyOf(give.id, wallet.balance.toString())}.`}
        />
        <FormAmount
          name="getAmount"
          label="You get"
          required
          big
          currency={get}
          left={<NameAvatar name={get.name} id={get.id} size="sm" />}
          right={<EconomyPick title="What do you want?" value={get} options={options} onChange={onGet} />}
          warning={
            rate && off > 0.2
              ? `1 ${give.symbol} = ${formatRate(rate)} ${get.symbol}. The ${basis}.`
              : undefined
          }
          helper={
            rate
              ? `1 ${give.symbol} = ${formatRate(rate)} ${get.symbol} · ${basis}`
              : `The ${basis}`.replace('The nobody', 'Nobody')
          }
        />
        <FormKey
          name="other"
          label="Trading with"
          required
          exclude={names.me}
          helper={`Their ${give.symbol} wallet receives yours; your ${get.symbol} wallet receives theirs.`}
        />
        <FormDateTime
          name="expires"
          label="Your lock expires"
          required
          presets={LOCK_PRESETS.map((p) => ({ ...p, seconds: Math.min(p.seconds, MAX_LOCK) }))}
          step={3600}
          min={MIN_LOCK}
          max={MAX_LOCK}
          helper="Theirs must expire at least an hour earlier."
        />
      </FormProvider>
      {mint.data ? (
        <Notice tone="danger" icon="alert" title={`${get.name} has a pending mint`}>
          New money could change what {get.symbol} is worth while you are locked. Wait until the vote ends.
        </Notice>
      ) : mint.data === false ? (
        <Notice
          tone="accent"
          icon="shield"
        >{`${get.name} has no pending mint. The app checks again before every step.`}</Notice>
      ) : null}
      {backup.savedAt ? null : (
        <Notice
          tone="warn"
          icon="alert"
          title="You have no backup"
          action={<LinkButton label="Back up now" onPress={() => router.push('/backup')} />}
        >
          Only this phone will hold the secret that gets you paid. If you lose it mid-trade, so is the secret.
        </Notice>
      )}
      {draft ? (
        <SignSheet
          open={open}
          onClose={close}
          title="Lock your half"
          intro="You are locking"
          amount={{ value: moneyOf(give.id, draft.deal.give_amount).split(' ')[0], symbol: give.symbol }}
          after={`for ${moneyOf(get.id, draft.deal.get_amount)} from ${other}`}
          rows={[
            { icon: 'user', title: 'Can only go to', subtitle: `${other}, or back to you` },
            {
              icon: 'clock',
              title: 'Comes back to you after',
              subtitle: dateTime(Number(draft.deal.maker_expires)),
            },
            {
              icon: 'key',
              title: 'Secret',
              subtitle: draft.backedUp
                ? 'Saved on this phone and in your backup'
                : 'Saved on this phone only',
            },
          ]}
          note="Nobody can take this without the secret on your phone. If they never lock, it comes back to you."
          payload={draft.built.payload}
          onConfirm={async () => {
            await lock.mutateAsync(draft);
            setDone(true);
            setOpen(false);
            toast(`${moneyOf(give.id, draft.deal.give_amount)} locked · send ${other} the deal link`);
          }}
          onError={(e) => {
            setOpen(false);
            toast(errorText(e), 'err');
            if (e instanceof UnknownOutcomeError) trade();
            else if (e instanceof LogosError) dropDraft(draft);
          }}
        />
      ) : null}
    </Screen>
  );
}

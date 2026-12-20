import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { getEconomy } from '@/shared/db/economies';
import { useEconomies, useNames } from '@/shared/db/hooks';
import { getTrade } from '@/shared/db/trades';
import { decodeDeal, type DealLink } from '@/shared/lib/deal';
import { hostOf, plural } from '@/shared/lib/format';
import { economyLink } from '@/shared/lib/links';
import { dateTime, duration, now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { UnknownOutcomeError, useMyWallet } from '@/shared/sync';
import {
  ActionButton,
  Card,
  CheckLine,
  StatusBadge,
  EmptyState,
  ListCard,
  Notice,
  Row,
  Screen,
  SignSheet,
  SkeletonRows,
  Text,
} from '@/shared/ui';
import { RegisterPrompt } from '../components/register-prompt';
import { DealSummary, moneyOf } from '../components/deal-summary';
import { useLockSecond, usePrepareSecondLock, useTheirLock } from '../queries/exchange';

const decode = (data: string): DealLink | undefined => {
  try {
    return decodeDeal(data);
  } catch {
    return undefined;
  }
};

export function CheckLockScreen({ data }: { data: string }) {
  const deal = decode(data);
  const names = useNames();
  const economies = useEconomies().data ?? [];
  const existing = deal && getTrade(deal.hashlock);
  if (!deal)
    return (
      <Screen title="Deal" back>
        <EmptyState icon="alert" title="This deal link is damaged">
          Ask for it again. Nothing was locked.
        </EmptyState>
      </Screen>
    );
  if (existing || deal.taker !== names.me)
    return (
      <Screen
        title="Deal"
        back
        footer={
          existing ? (
            <ActionButton
              label="Open the trade"
              onPress={() => router.replace(`/exchange/trade/${deal.hashlock}`)}
            />
          ) : undefined
        }
      >
        <DealSummary deal={deal} role={deal.maker === names.me ? 'maker' : 'taker'} />
        <EmptyState
          icon="swap"
          title={existing ? 'You are already in this trade' : 'This deal is for another wallet'}
        >
          {existing
            ? undefined
            : 'Only the wallet it names can answer it. Ask them to make one with your public key.'}
        </EmptyState>
      </Screen>
    );
  // Each side needs a ledger this phone has verified. A name or an address in a link proves nothing.
  const missing = [
    { id: deal.give_economy, server: deal.give_home },
    { id: deal.get_economy, server: deal.get_home },
  ].filter((m) => !economies.some((e) => e.id === m.id));
  if (missing.length)
    return (
      <Screen title={`Deal from ${names.of(deal.maker)}`} subtitle="Opened from a deal link" back>
        <DealSummary deal={deal} role="taker" />
        <Notice
          tone="warn"
          icon="shield"
          title={`Add ${missing.length === 2 ? 'both economies' : 'the other economy'} first`}
        >
          Your phone has to check a ledger itself before you lock against it. Compare the id with one from
          someone you trust.
        </Notice>
        <ListCard>
          {missing.map((m) => (
            <Row
              key={m.id}
              icon="server"
              title={hostOf(m.server)}
              subtitle={m.id}
              mono
              onPress={() =>
                router.push(
                  economyLink(m.id, m.server).replace(
                    'logoswallet://economy',
                    '/economies/add',
                  ) as '/economies/add',
                )
              }
            />
          ))}
        </ListCard>
      </Screen>
    );
  return <Check deal={deal} />;
}

function Check({ deal }: { deal: DealLink }) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  const other = names.of(deal.maker);
  const theirs = getEconomy(deal.give_economy);
  const mineIn = { give: useMyWallet(deal.give_economy), get: useMyWallet(deal.get_economy) };
  const check = useTheirLock(deal);
  const prepare = usePrepareSecondLock();
  const lock = useLockSecond();
  const [open, setOpen] = useState(false);
  const [declined, setDeclined] = useState(false);
  const amount = moneyOf(deal.get_economy, deal.get_amount);
  const report = check.data;
  const problems = report?.lines.filter((l) => !l.ok).length ?? 0;
  const unregistered = !mineIn.give.registered
    ? deal.give_economy
    : !mineIn.get.registered
      ? deal.get_economy
      : undefined;
  const poor = mineIn.get.registered && mineIn.get.balance < BigInt(deal.get_amount);
  const ready = prepare.data;

  const review = async () => {
    try {
      await prepare.mutateAsync(deal);
      setOpen(true);
    } catch (e) {
      toast(errorText(e), 'err');
      void check.refetch();
    }
  };
  return (
    <Screen
      testID="check-lock"
      title={`Deal from ${other}`}
      subtitle="Opened from a deal link"
      back
      onRefresh={() => check.refetch()}
      footer={
        declined ? (
          <ActionButton
            label="Back to trades"
            variant="secondary"
            onPress={() => router.dismissTo('/exchange/trades')}
          />
        ) : (
          <>
            {/* Any failed check means no Lock button (frontend.md 8.3). */}
            {report?.ok && !unregistered && !poor ? (
              <ActionButton
                icon="lock"
                label={`Lock ${amount}`}
                loading={prepare.isPending}
                onPress={() => void review()}
              />
            ) : null}
            <ActionButton
              label="Decline deal"
              variant="secondary"
              onPress={() => {
                setDeclined(true);
                toast('Deal declined · nothing was locked', 'info');
              }}
            />
          </>
        )
      }
    >
      <DealSummary deal={deal} role="taker" />
      <Card>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="heading" className="text-button">{`Their lock on ${theirs?.name}`}</Text>
          {report ? (
            report.ok ? (
              <StatusBadge icon="shield" label="All checks passed" />
            ) : (
              <StatusBadge tone="danger" icon="alert" label={plural(problems, 'problem')} />
            )
          ) : null}
        </View>
        {report ? (
          report.lines.map((l) => (
            <CheckLine key={l.text} ok={l.ok}>
              {l.text}
            </CheckLine>
          ))
        ) : check.isError ? (
          <Text variant="sub" tone="danger">
            {errorText(check.error)}
          </Text>
        ) : (
          <SkeletonRows rows={2} />
        )}
      </Card>
      {report && !report.ok ? (
        <Notice tone="danger" icon="alert" title="You can’t lock against this">
          {`Don't lock. ${report.pendingMint && problems === 1 ? 'Wait until the mint vote ends, then check again.' : `Ask ${other} to make a new deal.`}`}
        </Notice>
      ) : null}
      {report?.ok ? (
        <ListCard>
          <Row
            icon="clock"
            title="Your lock would expire"
            subtitle={`${dateTime(Number(deal.taker_expires_max))} · in ${duration(Number(deal.taker_expires_max) - now())}`}
          />
          <Row icon="shield" title="If they never claim" subtitle="You get yours back after that" />
        </ListCard>
      ) : null}
      {unregistered ? (
        <RegisterPrompt economyId={unregistered} />
      ) : poor ? (
        <Notice
          tone="warn"
          icon="wallet"
        >{`You need ${amount}, and you have ${moneyOf(deal.get_economy, mineIn.get.balance.toString())}.`}</Notice>
      ) : null}
      {ready ? (
        <SignSheet
          open={open}
          onClose={() => setOpen(false)}
          title="Lock your half"
          intro="You are locking"
          amount={{ value: amount.split(' ')[0], symbol: amount.split(' ')[1] }}
          after={`for ${moneyOf(deal.give_economy, deal.give_amount)} from ${other}`}
          rows={[
            { icon: 'user', title: 'Can only go to', subtitle: `${other}, or back to you` },
            {
              icon: 'clock',
              title: 'Comes back to you after',
              subtitle: dateTime(Number(ready.built.fields.expires)),
            },
            {
              icon: 'swap',
              title: 'When they claim it',
              subtitle: 'Your phone, or either server, claims your half for you',
            },
          ]}
          note="Their lock passed every check a moment ago. Once they take yours, the secret that pays you is public."
          payload={ready.built.payload}
          onConfirm={async () => {
            await lock.mutateAsync({ deal, built: ready.built });
            setOpen(false);
            toast(`${amount} locked · waiting for ${other}`);
            router.replace(`/exchange/trade/${deal.hashlock}`);
          }}
          onError={(e) => {
            setOpen(false);
            toast(errorText(e), 'err');
            if (e instanceof UnknownOutcomeError) router.replace(`/exchange/trade/${deal.hashlock}`);
          }}
        />
      ) : null}
    </Screen>
  );
}

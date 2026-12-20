import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { getEconomy, listEntries, type EntryRow } from '@/shared/db/economies';
import { useNames, useTrade } from '@/shared/db/hooks';
import { isOpen, type TradeRow, type Watch } from '@/shared/db/trades';
import { SigningCancelledError } from '@/shared/keys';
import { shortHash } from '@/shared/lib/format';
import { shareText } from '@/shared/lib/share';
import { clock, dateTime, duration, now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { useVerifiedState } from '@/shared/sync';
import {
  ActionButton,
  Card,
  EmptyState,
  AppIcon,
  ListCard,
  Notice,
  Row,
  Screen,
  Sheet,
  SkeletonRows,
  Text,
  useConfirmLabel,
} from '@/shared/ui';
import { DealShare } from '../components/deal-share';
import { DealSummary, moneyOf } from '../components/deal-summary';
import { sides } from '../lib/check';
import { dealOf, locksOf } from '../lib/engine';
import { dealSharedAt, useAdvance, useClaim, useWatchTrade } from '../queries/exchange';

type Step = { title: string; detail: string; state: 'done' | 'now' | 'next' | 'failed' };

const entryOf = (economy: string, match: (e: EntryRow) => boolean) =>
  listEntries(economy).find(match)?.sequence;
const endedBy = (economy: string, lock: string | undefined) =>
  lock
    ? entryOf(
        economy,
        (e) =>
          (e.type === 'exchange.claim' || e.type === 'exchange.refund') &&
          e.payload.includes(`"lock":"${lock}"`),
      )
    : undefined;

export function TradeScreen({ hashlock, embedded }: { hashlock: string; embedded?: boolean }) {
  const { data: trade, isLoading } = useTrade(hashlock);
  if (!trade)
    return (
      <Screen title="Trade" back={!embedded}>
        {isLoading ? <SkeletonRows /> : <EmptyState icon="swap" title="That trade isn’t on this phone" />}
      </Screen>
    );
  return <Trade trade={trade} embedded={embedded} />;
}

function Trade({ trade: t, embedded }: { trade: TradeRow; embedded?: boolean }) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  const watch = useWatchTrade(t);
  const claim = useClaim();
  const move = useAdvance();
  // Re-read both halves whenever either verified ledger moves.
  useVerifiedState(t.my_economy);
  useVerifiedState(t.their_economy);
  const [sharing, setSharing] = useState(false);
  const deal = dealOf(t);
  const s = sides(deal, t.role);
  const { mine, theirs } = locksOf(t);
  const other = names.of(s.other);
  const [give, get] = [moneyOf(s.mine.economy, s.mine.amount), moneyOf(s.theirs.economy, s.theirs.amount)];
  const maker = t.role === 'maker';
  const expired = !!mine && mine.status === 'locked' && Number(mine.expires) < now();
  const claimLabel = useConfirmLabel(`Claim ${get}`);
  const their = getEconomy(t.their_economy);
  const my = getEconomy(t.my_economy);

  const run = () =>
    claim.mutate(t.hashlock, {
      onSuccess: (r) =>
        toast(
          r.status === 'complete'
            ? `Claimed ${get} · both sides done`
            : `Claimed ${get} · paying ${other} next`,
        ),
      onError: (e) => toast(errorText(e), e instanceof SigningCancelledError ? 'info' : 'err'),
    });
  const refresh = () =>
    move.mutateAsync(t.hashlock).then(
      (status) =>
        toast(
          status === 'refunded'
            ? `${give} is back in your wallet`
            : status === 'complete'
              ? 'Both sides done'
              : 'Nothing new yet',
          status === t.status ? 'info' : 'ok',
        ),
      (e: unknown) => toast(errorText(e), 'err'),
    );

  const steps: Step[] = [
    ...(maker
      ? [{ title: 'Secret made and saved', detail: 'On this phone, before locking', state: 'done' as const }]
      : []),
    ...(maker
      ? []
      : [
          {
            title: `${other} locked ${get}`,
            detail: 'All checks passed before you locked',
            state: 'done' as const,
          },
        ]),
    mine
      ? {
          title: `You locked ${give}`,
          detail: `Entry ${mine.sequence} · expires ${clock(Number(mine.expires))}`,
          state: 'done',
        }
      : { title: `You lock ${give}`, detail: 'Checking whether it landed', state: 'now' },
    ...(maker
      ? [
          theirs
            ? {
                title: `${other} locked ${get}`,
                detail: `Entry ${theirs.sequence} on ${their?.name} · expires ${clock(Number(theirs.expires))}`,
                state: 'done' as const,
              }
            : {
                title: `${other} locks ${get}`,
                detail: `Before ${clock(Number(deal.taker_expires_max))}`,
                state: (isOpen(t) ? 'now' : 'failed') as Step['state'],
              },
          theirs?.status === 'claimed'
            ? {
                title: `You claimed ${get}`,
                detail: `Entry ${endedBy(t.their_economy, theirs.id)} on ${their?.name}`,
                state: 'done' as const,
              }
            : {
                title: `You claim ${get}`,
                detail: 'This publishes the secret. Do it early',
                state: (t.status === 'claimable' ? 'now' : isOpen(t) ? 'next' : 'failed') as Step['state'],
              },
          mine?.status === 'claimed'
            ? {
                title: `${other} got ${give}`,
                detail: `Claimed for them · entry ${endedBy(t.my_economy, mine.id)}`,
                state: 'done' as const,
              }
            : {
                title: `${other} gets ${give}`,
                detail: 'Your app claims it for them right after yours',
                state: (isOpen(t) ? 'next' : 'failed') as Step['state'],
              },
        ]
      : [
          mine?.status === 'claimed'
            ? {
                title: `${other} claimed ${give}`,
                detail: `Entry ${endedBy(t.my_economy, mine.id)} · the secret is public now`,
                state: 'done' as const,
              }
            : {
                title: `${other} claims ${give}`,
                detail: 'That makes the secret public',
                state: (isOpen(t) ? 'now' : 'failed') as Step['state'],
              },
          theirs?.status === 'claimed'
            ? {
                title: `You got ${get}`,
                detail: `Entry ${endedBy(t.their_economy, theirs.id)} on ${their?.name}`,
                state: 'done' as const,
              }
            : {
                title: `You get ${get}`,
                detail: 'Your phone, or either server, claims it for you',
                state: (isOpen(t) ? 'next' : 'failed') as Step['state'],
              },
        ]),
  ];

  const evidence = () =>
    shareText(
      JSON.stringify(
        {
          trade: t.hashlock,
          role: t.role,
          deal,
          secret: mine?.secret ?? theirs?.secret,
          my_lock: mine,
          their_lock: theirs,
          entries: [...listEntries(t.my_economy), ...listEntries(t.their_economy)].filter((e) =>
            [mine?.id, theirs?.id].some((id) => id && (e.operation === id || e.payload.includes(id))),
          ),
        },
        null,
        1,
      ),
      'Evidence of a trade',
    ).then((ok) => ok && toast('Evidence shared', 'info'));

  let footer: ReactNode;
  if (t.status === 'claimable')
    footer = (
      <ActionButton
        icon="finger"
        label={maker ? claimLabel : `Claim ${get}`}
        loading={claim.isPending || move.isPending}
        onPress={maker ? run : () => void refresh()}
        testID="claim"
      />
    );
  else if (expired)
    footer = (
      <ActionButton
        icon="refresh"
        label={`Get ${give} back`}
        loading={move.isPending}
        onPress={() => void refresh()}
      />
    );
  else if (t.status === 'one_sided')
    footer = (
      <ActionButton icon="link" label="Share evidence" variant="secondary" onPress={() => void evidence()} />
    );
  else if (!isOpen(t) && !embedded)
    footer = (
      <ActionButton
        label="Back to markets"
        variant="secondary"
        onPress={() => router.dismissTo('/exchange')}
      />
    );
  const deadline = maker ? (theirs?.status === 'locked' ? Number(theirs.expires) : undefined) : undefined;
  const relays = (JSON.parse(t.relay_watches) as Watch[]).length;
  const shared = dealSharedAt(t.hashlock);

  return (
    <Screen
      testID={`trade-screen-${t.status}`}
      title={`Trade with ${other}`}
      subtitle={`Started ${dateTime(t.created)}`}
      back={!embedded}
      footer={footer}
      onRefresh={refresh}
    >
      <DealSummary deal={deal} role={t.role} />
      {t.status === 'complete' ? (
        <Notice tone="up" icon="check" title="Trade complete">
          {`+${get} to you · ${give} to ${other}`}
        </Notice>
      ) : t.status === 'refunded' ? (
        <Notice tone="info" icon="refresh" title="Refunded">
          {`${give} is back in your wallet. The trade didn't happen.`}
        </Notice>
      ) : t.status === 'one_sided' ? (
        <Notice tone="danger" icon="alert" title="Settled on one side only">
          {theirs?.status === 'claimed'
            ? `You were paid ${get}, but your ${give} came back to you before ${other} was paid. LOGOS never reverses a claim. To put it right, send them ${give}.`
            : `${other} claimed your ${give}, but their lock ended before you were paid. LOGOS never reverses a claim; any remedy is a new transfer agreed between you.`}
        </Notice>
      ) : t.status === 'preparing' ? (
        <Notice tone="warn" icon="clock" title="Not sure yet">
          {`${my?.name} didn't answer when you locked. The app keeps checking, and your money can only go to ${other} or back to you.`}
        </Notice>
      ) : null}
      {watch.isError && isOpen(t) ? (
        <Notice tone="warn" icon="wifioff">
          {errorText(watch.error)}
        </Notice>
      ) : null}
      <Card className="gap-4">
        {steps.map((x, i) => (
          <StepLine key={x.title} step={x} number={i + 1} />
        ))}
      </Card>
      {isOpen(t) ? (
        <ListCard>
          {deadline ? (
            <Row
              icon="clock"
              iconColor="warn"
              title="Time left to claim"
              subtitle={`${duration(deadline - now())} before ${other}'s lock expires`}
            />
          ) : null}
          {maker && !theirs ? (
            <Row
              icon="link"
              title="Deal link"
              subtitle={shared ? `Shared at ${clock(shared)}` : `Send it to ${other}`}
              onPress={() => setSharing(true)}
            />
          ) : null}
          {!maker ? (
            <Row
              icon="server"
              title="Claim relays"
              subtitle={
                relays
                  ? `${relays} of 2 servers also watch this trade`
                  : 'Not registered yet. The app keeps trying'
              }
            />
          ) : null}
        </ListCard>
      ) : (
        <ListCard>
          {mine?.secret || theirs?.secret ? (
            <Row
              icon="key"
              title="Evidence kept on this phone"
              subtitle={`Secret ${shortHash((mine?.secret ?? theirs?.secret) as string)} and both lock ids`}
            />
          ) : null}
          {mine ? (
            <Row
              icon="book"
              title="Ledger entries"
              subtitle={[`${my?.name} #${mine.sequence}`, theirs ? `${their?.name} #${theirs.sequence}` : '']
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push(`/ledger/entry/${mine.sequence}?economy=${t.my_economy}`)}
            />
          ) : null}
        </ListCard>
      )}
      <Sheet open={sharing} onClose={() => setSharing(false)} title="Deal link">
        <DealShare deal={deal} name={other} />
      </Sheet>
    </Screen>
  );
}

function StepLine({ step, number }: { step: Step; number: number }) {
  const look = { done: 'bg-accent-soft', now: 'bg-info-soft', next: 'bg-muted', failed: 'bg-danger-soft' }[
    step.state
  ];
  return (
    <View
      className="flex-row gap-3"
      accessible
      accessibilityLabel={`Step ${number}, ${{ done: 'done', now: 'now', next: 'later', failed: 'did not happen' }[step.state]}: ${step.title}. ${step.detail}`}
    >
      <View className={`size-7 items-center justify-center rounded-full ${look}`}>
        {step.state === 'done' ? (
          <AppIcon name="check" size={15} color="accent" strokeWidth={2.25} />
        ) : step.state === 'failed' ? (
          <AppIcon name="x" size={15} color="danger" strokeWidth={2.25} />
        ) : (
          <Text variant="chip" tone={step.state === 'now' ? 'info' : 'ink3'} maxFontSizeMultiplier={1}>
            {number}
          </Text>
        )}
      </View>
      <View className="shrink grow">
        <Text variant="strong" tone={step.state === 'next' ? 'ink2' : 'default'}>
          {step.title}
        </Text>
        <Text variant="small">{step.detail}</Text>
      </View>
    </View>
  );
}

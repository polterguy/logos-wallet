import { router } from 'expo-router';
import { View } from 'react-native';
import { formatAmount } from '@/core';
import { errorText } from '@/shared/api/errors';
import { getEntryByOperation } from '@/shared/db/economies';
import { useCurrentEconomy, useNames } from '@/shared/db/hooks';
import { shortKey } from '@/shared/lib/format';
import { dateTime, now } from '@/shared/lib/time';
import { useMyWallet, useVerifiedState } from '@/shared/sync';
import {
  NameAvatar,
  ActionButton,
  Card,
  StatusBadge,
  EmptyState,
  AppIcon,
  ListCard,
  Notice,
  Progress,
  Row,
  Screen,
  SkeletonRows,
  Text,
  VoteBar,
} from '@/shared/ui';
import { VoteButtons } from '../components/vote-buttons';
import { LABELS, reasonText, sentence, supplyImpact, tally, tallyWords, titleOf } from '../lib/proposal';
import { useProposal } from '../queries/governance';

const STATUS = {
  pending: { label: 'Pending', tone: 'warn', icon: 'clock' },
  executed: { label: 'Executed', tone: 'up', icon: 'check' },
  rejected: { label: 'Rejected', tone: 'danger', icon: 'x' },
  invalid: { label: 'No longer valid', tone: 'danger', icon: 'x' },
  expired: { label: 'Expired', tone: 'danger', icon: 'clock' },
} as const;

export function ProposalDetailScreen({
  id,
  embedded,
}: {
  id: string;
  /** Beside the list on wide screens. */ embedded?: boolean;
}) {
  const economy = useCurrentEconomy();
  const state = useVerifiedState(economy?.id);
  const mine = useMyWallet(economy?.id);
  const names = useNames();
  const q = useProposal(economy, id);
  if (!economy || !state || !q.data)
    return (
      <Screen title="Proposal" subtitle={economy?.name} back={!embedded}>
        {q.isError ? (
          <EmptyState icon="alert" title="Couldn’t open this proposal">
            {errorText(q.error)}
          </EmptyState>
        ) : (
          <SkeletonRows rows={4} />
        )}
      </Screen>
    );
  const { detail, parsed: p } = q.data;
  const votes = tally(detail, economy.id, state);
  const open = detail.status === 'pending' && p.expires > now();
  const status = STATUS[detail.status === 'pending' && !open ? 'expired' : detail.status];
  const look = LABELS[p.type];
  const voteOf = (k: string) => (votes.yes.includes(k) ? 'yes' : votes.no.includes(k) ? 'no' : undefined);
  const my = names.me ? voteOf(names.me) : undefined;
  const entry = detail.status === 'executed' ? getEntryByOperation(economy.id, p.id) : undefined;
  const impact =
    p.type === 'mint' && p.amount ? supplyImpact(p.amount, state, names.me, p.recipient) : undefined;
  const reason = reasonText(p.reason);
  const people = [...new Set([...state.elders, ...votes.yes, ...votes.no])];
  const back = (
    <ActionButton variant="secondary" label="Back to proposals" onPress={() => router.dismissTo('/govern')} />
  );
  return (
    <Screen
      title="Proposal"
      subtitle={economy.name}
      back={!embedded}
      footer={
        open && mine.elder && !my ? (
          <VoteButtons economy={economy} proposal={p} />
        ) : my && !embedded ? (
          back
        ) : undefined
      }
      onRefresh={() => q.refetch()}
    >
      <View className="flex-row flex-wrap gap-2">
        <StatusBadge label={look.label} icon={look.icon} tone={look.tone} />
        <StatusBadge label={status.label} icon={status.icon} tone={status.tone} />
      </View>
      <Text variant="title" accessibilityRole="header">
        {titleOf(p, economy, names.of)}
      </Text>
      <Text tone="ink2">
        {[
          reason && sentence(reason),
          impact && detail.status !== 'executed'
            ? `Supply goes from ${formatAmount(impact.before, economy.precision)} to ${formatAmount(impact.after, economy.precision)} ${economy.symbol}, so every other holder's share falls by ${impact.dilution}.`
            : undefined,
          p.type === 'server.migrate' ? 'Every wallet follows the move once it executes.' : undefined,
          `Proposed by ${p.proposer === names.me ? 'you' : names.of(p.proposer)}.`,
        ]
          .filter(Boolean)
          .join(' ')}
      </Text>
      {p.reason && !reason ? (
        <Notice
          tone="info"
          icon="hash"
        >{`The proposer wrote a reason and kept it off the ledger. Ask them for it: its fingerprint is ${p.reason.slice(0, 12)}.`}</Notice>
      ) : null}
      <Card className="gap-2">
        <VoteBar yes={votes.yes.length} total={votes.elders} label={tallyWords(votes, detail.status)} />
        <Text variant="sub">{`${tallyWords(votes, detail.status)}${entry ? ` at entry ${entry.sequence}` : ''}`}</Text>
        {people.map((k) => {
          const v = voteOf(k);
          return (
            <View key={k} className="min-h-row flex-row items-center gap-3 border-t border-line pt-2">
              <NameAvatar name={names.of(k)} id={k} size="sm" />
              <View className="shrink grow">
                <Text variant="strong">{names.of(k)}</Text>
                <Text variant="sub">
                  {v ? `Voted ${v} · signature checked` : open ? 'Not voted yet' : 'Didn’t vote'}
                </Text>
              </View>
              {v ? (
                <AppIcon
                  name={v === 'yes' ? 'check' : 'x'}
                  size={18}
                  color={v === 'yes' ? 'accent' : 'danger'}
                />
              ) : null}
            </View>
          );
        })}
      </Card>
      {impact && detail.status !== 'executed' ? (
        <Card>
          <View className="flex-row items-center justify-between">
            <Text variant="label">Supply impact</Text>
            <StatusBadge tone="warn" label={`+${impact.raise}`} />
          </View>
          {(
            [
              ['Now', impact.before],
              ['After', impact.after],
            ] as const
          ).map(([label, v]) => (
            <View key={label} className="gap-1">
              <View className="flex-row flex-wrap justify-between gap-2">
                <Text variant="small">{label}</Text>
                <Text variant="mono">{formatAmount(v, economy.precision)}</Text>
              </View>
              <Progress
                value={(Number((v * 1000n) / impact.after) / 1000) * 100}
                accessibilityLabel={`${label}: ${formatAmount(v, economy.precision)}`}
              />
            </View>
          ))}
          <Text variant="sub">
            {`${impact.holds ? `Your share: ${impact.share} → ${impact.shareAfter}. ` : ''}Recipient ${shortKey(p.recipient ?? '')}. Closes ${dateTime(p.expires)}.`}
          </Text>
        </Card>
      ) : (
        <ListCard>
          {detail.status === 'executed' ? (
            <Row icon="hash" title="Proposal id" subtitle={p.id} mono />
          ) : (
            <Row
              icon="clock"
              title={open ? 'Voting closes' : 'Voting closed'}
              subtitle={dateTime(p.expires)}
            />
          )}
          {p.server ? <Row icon="server" title="New home server" subtitle={p.server} mono /> : null}
          {p.elder ? <Row icon="key" title="Elder’s key" subtitle={p.elder} mono /> : null}
        </ListCard>
      )}
    </Screen>
  );
}

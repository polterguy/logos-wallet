import { View } from 'react-native';
import type { Proposal } from '@/shared/api/logos';
import type { EconomyRow } from '@/shared/db/economies';
import { useNames } from '@/shared/db/hooks';
import { duration, now, serverTime, shortDay } from '@/shared/lib/time';
import { useVerifiedState } from '@/shared/sync';
import { ActionButton, Card, StatusBadge, AppIcon, Pressable, Skeleton, Text, VoteBar } from '@/shared/ui';
import {
  LABELS,
  reasonText,
  sentence,
  tally,
  tallyWords,
  titleOf,
  type ParsedProposal,
} from '../lib/proposal';
import { useProposal } from '../queries/governance';
import { openProposal, VoteButtons } from './vote-buttons';

export function ProposalCard({
  economy,
  proposal: p,
  status,
  created,
  elder,
  onOpen = openProposal,
}: {
  economy: EconomyRow;
  proposal: ParsedProposal;
  status: Proposal['status'];
  created: string | null;
  elder: boolean;
  /** Opens it beside the list on wide screens. */
  onOpen?: (id: string) => void;
}) {
  const names = useNames();
  const state = useVerifiedState(economy.id);
  const detail = useProposal(economy, p.id).data?.detail;
  const votes = detail && state ? tally(detail, economy.id, state) : undefined;
  const mine =
    votes && names.me
      ? votes.yes.includes(names.me)
        ? 'yes'
        : votes.no.includes(names.me)
          ? 'no'
          : undefined
      : undefined;
  const look = LABELS[p.type];
  const open = status === 'pending' && p.expires > now();
  const made = serverTime(created);
  const when = open
    ? `Expires in ${duration(p.expires - now())}`
    : status === 'pending'
      ? `Expired ${shortDay(p.expires)}`
      : made
        ? `Proposed ${shortDay(made)}`
        : '';
  const reason = reasonText(p.reason);
  const by = p.proposer === names.me ? 'you' : names.of(p.proposer);
  const title = titleOf(p, economy, names.of);
  return (
    <Card testID={`proposal-${p.type}`}>
      <Pressable
        scaleTo={0.99}
        accessibilityLabel={`${title}. ${votes ? tallyWords(votes, status) : ''}`}
        onPress={() => onOpen(p.id)}
      >
        <View className="gap-2.5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <StatusBadge label={look.label} icon={look.icon} tone={look.tone} />
            <Text variant="small">{when}</Text>
          </View>
          <Text variant="heading" className="text-button">
            {title}
          </Text>
          <Text variant="sub">{`${reason ? `${sentence(reason)} ` : ''}Proposed by ${by}.`}</Text>
          {votes ? (
            <>
              <VoteBar yes={votes.yes.length} total={votes.elders} label={tallyWords(votes, status)} />
              <Text variant="sub">{tallyWords(votes, status)}</Text>
            </>
          ) : (
            <Skeleton className="h-2" />
          )}
        </View>
      </Pressable>
      {mine ? (
        <>
          <View className="flex-row items-center gap-2">
            <AppIcon
              name={mine === 'yes' ? 'check' : 'x'}
              size={16}
              color={mine === 'yes' ? 'accent' : 'danger'}
            />
            <Text variant="sub" tone={mine === 'yes' ? 'accent' : 'danger'}>{`You voted ${mine}`}</Text>
          </View>
          {open ? (
            <ActionButton size="sm" variant="secondary" label="Details" onPress={() => onOpen(p.id)} />
          ) : null}
        </>
      ) : open && elder && votes ? (
        <VoteButtons small yesFirst economy={economy} proposal={p} />
      ) : null}
    </Card>
  );
}

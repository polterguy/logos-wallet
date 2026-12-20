import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { useNames } from '@/shared/db/hooks';
import { withXp } from '@/shared/lib/progress';
import { dateTime } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, SignSheet } from '@/shared/ui';
import { LABELS, titleOf, type ParsedProposal } from '../lib/proposal';
import { useVote } from '../queries/governance';

/** Yes and no, each behind its own sign sheet. `onVoted` lets the card change at once. */
export function VoteButtons({
  economy,
  proposal,
  small,
  yesFirst,
  onVoted,
}: {
  economy: EconomyRow;
  proposal: ParsedProposal;
  small?: boolean;
  yesFirst?: boolean;
  onVoted?: (v: 'yes' | 'no') => void;
}) {
  const [vote, setVote] = useState<'yes' | 'no'>('yes');
  const [open, setOpen] = useState(false);
  const cast = useVote(economy);
  const names = useNames();
  const toast = useToast((s) => s.show);
  const online = useOnline((s) => s.online);
  const ask = (v: 'yes' | 'no') => () => {
    if (!online) return toast(`You're offline. Voting needs ${economy.name}'s server.`, 'err');
    setVote(v);
    setOpen(true);
  };
  const size = small ? 'sm' : 'default';
  const yes = (
    <ActionButton
      key="yes"
      grow
      size={size}
      icon={small ? undefined : 'finger'}
      label="Vote yes"
      onPress={ask('yes')}
    />
  );
  const no = (
    <ActionButton key="no" grow size={size} variant="secondary" label="Vote no" onPress={ask('no')} />
  );
  return (
    <>
      <View className="flex-row flex-wrap gap-2.5">{yesFirst ? [yes, no] : [no, yes]}</View>
      <SignSheet
        open={open}
        onClose={() => setOpen(false)}
        title={vote === 'yes' ? 'Vote yes' : 'Vote no'}
        intro={titleOf(proposal, economy, names.of)}
        rows={[
          { icon: LABELS[proposal.type].icon, title: 'Proposal', subtitle: proposal.id, mono: true },
          { icon: 'server', title: 'Economy', subtitle: economy.name },
          { icon: 'clock', title: 'Voting closes', subtitle: dateTime(proposal.expires) },
        ]}
        note="A vote is signed with your key and is final. You can't change it later."
        onConfirm={async () => {
          const r = await cast.mutateAsync({ proposal, vote });
          setOpen(false);
          onVoted?.(vote);
          toast(
            withXp(r.executed ? 'Vote signed · the proposal passed' : 'Vote signed', r.xp),
            vote === 'yes' ? 'ok' : 'info',
          );
        }}
      />
    </>
  );
}

export const openProposal = (id: string) => router.push(`/govern/proposal/${id}`);

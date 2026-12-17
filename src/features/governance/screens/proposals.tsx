import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { errorText } from '@/shared/api/errors';
import { useOnline } from '@/shared/api/online';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { hostOf, plural } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import { syncEconomy, useFollow, useMyWallet } from '@/shared/sync';
import {
  ActionButton,
  Card,
  ConnectionBanner,
  EmptyState,
  IconButton,
  Notice,
  Screen,
  TabPicker,
  SkeletonRows,
  Text,
} from '@/shared/ui';
import { ProposalCard } from '../components/proposal-card';
import { useProposals, useToSignCount, type Tab } from '../queries/governance';

const TABS: { value: Tab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'executed', label: 'Executed' },
  { value: 'rejected', label: 'Rejected' },
];
const EMPTY: Record<Tab, [string, string]> = {
  pending: [
    'Nothing to vote on',
    'Anyone registered here can propose new money, a new elder or a move to another server.',
  ],
  executed: ['Nothing executed yet', 'Proposals most elders agreed to show up here.'],
  rejected: ['Nothing rejected', 'Proposals stay visible, so anyone can see what was asked.'],
};

export function ProposalsScreen({
  switcher,
  onOpen,
}: {
  switcher?: ReactNode;
  onOpen?: (id: string) => void;
}) {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  const follow = useFollow(economy);
  const [tab, setTab] = useState<Tab>('pending');
  const proposals = useProposals(economy, tab);
  const toSign = useToSignCount(economy, mine.elder);
  const online = useOnline((s) => s.online);
  const toast = useToast((s) => s.show);
  if (!economy)
    return (
      <Screen title="Govern">
        <EmptyState
          icon="gov"
          title="Join an economy first"
          action={
            <ActionButton label="Add an economy" icon="plus" onPress={() => router.push('/economies/add')} />
          }
        >
          Its proposals and elders show up here.
        </EmptyState>
      </Screen>
    );
  const propose = () => {
    if (!online) return toast(`You're offline. Proposing needs ${economy.name}'s server.`, 'err');
    if (!mine.registered) return toast(`Register in ${economy.name} before you propose`, 'err');
    router.push('/govern/new');
  };
  const waiting = tab === 'pending' ? (proposals.data?.list.length ?? 0) : 0;
  return (
    <Screen
      header={switcher}
      width="list"
      right={
        <>
          {mine.elder ? (
            <IconButton
              icon="pen"
              label="Elder tools"
              badge={toSign}
              onPress={() => router.push('/elder/to-sign')}
            />
          ) : null}
          <IconButton icon="users" label="Elders" onPress={() => router.push('/govern/elders')} />
          <IconButton icon="plus" label="New proposal" onPress={propose} />
        </>
      }
      banner={
        <ConnectionBanner
          verifiedAt={economy.verified_at}
          unreachable={follow.unreachable ? hostOf(economy.home) : undefined}
          onRetry={() => void follow.refresh()}
        />
      }
      onRefresh={() => Promise.all([syncEconomy(economy.id).catch(() => undefined), proposals.refetch()])}
    >
      <TabPicker options={TABS} value={tab} onChange={setTab} label="Proposals" />
      {mine.elder && tab === 'pending' && (waiting || toSign) ? (
        <Notice
          tone="info"
          icon="gov"
        >{`You are an elder here. ${plural(waiting, 'proposal is', 'proposals are')} open${toSign ? `, and ${plural(toSign, 'checkpoint waits', 'checkpoints wait')} for your signature` : ''}.`}</Notice>
      ) : null}
      {proposals.data?.broken ? (
        <Notice
          tone="danger"
          icon="alert"
        >{`${plural(proposals.data.broken, 'proposal')} didn't match its own signature, so the app left it out.`}</Notice>
      ) : null}
      {proposals.isLoading ? (
        <Card>
          <SkeletonRows rows={2} />
        </Card>
      ) : proposals.isError && !proposals.data ? (
        <Notice tone="warn" icon="alert" title="Couldn’t load the proposals">
          {errorText(proposals.error)}
        </Notice>
      ) : proposals.data?.list.length ? (
        proposals.data.list.map((x) => (
          <ProposalCard
            key={x.parsed.id}
            economy={economy}
            proposal={x.parsed}
            status={x.status}
            created={x.created}
            elder={mine.elder}
            onOpen={onOpen}
          />
        ))
      ) : online ? (
        <EmptyState icon="gov" title={EMPTY[tab][0]}>
          {EMPTY[tab][1]}
        </EmptyState>
      ) : (
        <Text variant="sub" align="center">
          Proposals need a connection.
        </Text>
      )}
    </Screen>
  );
}

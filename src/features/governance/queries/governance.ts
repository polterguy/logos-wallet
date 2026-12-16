import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payloads, toHex } from '@/core';
import { write } from '@/shared/api/client';
import { logos } from '@/shared/api/logos';
import { assertOnline, useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { award } from '@/shared/db/progress';
import { getPublicKey } from '@/shared/keys';
import { earn } from '@/shared/lib/progress';
import { now } from '@/shared/lib/time';
import { signPayload, syncEconomy, verifiedState } from '@/shared/sync';
import {
  hashReason,
  keepReason,
  parseProposal,
  type ParsedProposal,
  type ProposalType,
} from '../lib/proposal';

export type Tab = 'pending' | 'executed' | 'rejected';

/** Proposals whose payload, id and proposer signature all check out. One that doesn't is left out and counted. */
export function useProposals(e: EconomyRow | undefined, tab: Tab) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['governance', e?.id, 'proposals', tab],
    enabled: !!e && online,
    queryFn: async () => {
      const economy = e as EconomyRow;
      const pending = await logos.proposals(economy.home, 'pending', { limit: 100 });
      const expired = (x: { expires: string }) => Number(x.expires) <= now();
      const raw =
        tab === 'pending'
          ? pending.filter((x) => !expired(x))
          : tab === 'executed'
            ? await logos.proposals(economy.home, 'executed', { limit: 50 })
            : [
                ...pending.filter(expired),
                ...(await logos.proposals(economy.home, 'rejected', { limit: 50 })),
                ...(await logos.proposals(economy.home, 'invalid', { limit: 50 })),
              ];
      let broken = 0;
      const list = raw.flatMap((x) => {
        try {
          return [{ parsed: parseProposal(x, economy.id), status: x.status, created: x.created }];
        } catch {
          broken++;
          return [];
        }
      });
      return { list, broken };
    },
  });
}

export function useProposal(e: EconomyRow | undefined, id: string) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['governance', e?.id, 'proposal', id],
    enabled: !!e && online,
    queryFn: async () => {
      const detail = await logos.proposal((e as EconomyRow).home, id);
      return { detail, parsed: parseProposal(detail, (e as EconomyRow).id) };
    },
  });
}

/** An elder votes once. The ledger is synced afterwards, because the last yes executes the proposal. */
export function useVote(e: EconomyRow) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ proposal, vote }: { proposal: ParsedProposal; vote: 'yes' | 'no' }) => {
      const elder = getPublicKey() as string;
      const built = payloads.vote({ economy: e.id, elder, proposal: proposal.id, vote });
      const { signature } = await signPayload(built, vote === 'yes' ? 'Vote yes' : 'Vote no');
      await write(e, 'votes', { proposal: proposal.id, elder, vote, signature });
      award(`vote:${proposal.id}`, 0);
      const xp = earn('voter');
      await syncEconomy(e.id).catch(() => undefined);
      return { xp, executed: verifiedState(e.id)?.executed.has(proposal.id) ?? false };
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['governance', e.id] }),
  });
}

const nonce = () => toHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));

export type NewProposal = {
  type: ProposalType;
  amount?: string;
  recipient?: string;
  elder?: string;
  server?: string;
  reason: string;
  expires: number;
};
export function buildProposal(e: EconomyRow, p: NewProposal) {
  const state = verifiedState(e.id);
  if (!state) throw new Error('That economy is not on this phone');
  return payloads.proposal({
    type: p.type,
    economy: e.id,
    proposer: getPublicKey() as string,
    elders_version: state.eldersVersion.toString(),
    expires: String(p.expires),
    nonce: nonce(),
    amount: p.amount,
    recipient: p.recipient,
    reason: p.type === 'mint' ? hashReason(p.reason) : undefined,
    elder: p.elder,
    server: p.server,
  });
}

export function usePropose(e: EconomyRow) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ built, reason }: { built: ReturnType<typeof buildProposal>; reason: string }) => {
      const { signature } = await signPayload(built, 'Sign the proposal');
      const { economy: _, ...fields } = built.fields;
      keepReason(reason);
      await write(e, 'proposals', { ...fields, signature });
      return built.id;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['governance', e.id] }),
  });
}

/** Catch up before building: a proposal for an older eldership is refused. */
export const useFreshState = () =>
  useMutation({
    mutationFn: async (id: string) => {
      assertOnline();
      await syncEconomy(id);
    },
  });

/** Which elders have a delegate key set. */
export function useDelegates(e: EconomyRow | undefined, elders: string[]) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['governance', e?.id, 'delegates', elders.length],
    enabled: !!e && online && elders.length > 0,
    queryFn: async () => {
      const found = await Promise.all(
        elders
          .slice(0, 30)
          .map(async (k) => [k, (await logos.delegate((e as EconomyRow).home, k)).delegate] as const),
      );
      return new Set(found.filter(([, d]) => d).map(([k]) => k));
    },
  }).data;
}

/** For the elder tools' badge: checkpoints and squashes still missing this elder's signature. */
export function useToSignCount(e: EconomyRow | undefined, elder: boolean) {
  const online = useOnline((s) => s.online);
  return (
    useQuery({
      queryKey: ['governance', e?.id, 'to-sign'],
      enabled: !!e && elder && online,
      queryFn: async () => {
        const home = (e as EconomyRow).home;
        const key = getPublicKey();
        const open = (await logos.checkpoints(home, undefined, { limit: 25 })).filter(
          (c) => c.status === 'pending' || c.squash === 'requested',
        );
        const details = await Promise.all(open.map((c) => logos.checkpoint(home, c.id)));
        return details.filter(
          (c) =>
            !c.signatures.some(
              (s) => s.elder === key && s.kind === (c.status === 'pending' ? 'checkpoint' : 'squash'),
            ),
        ).length;
      },
    }).data ?? 0
  );
}

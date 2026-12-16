import { formatAmount, payloads, sha256, verify, type EconomyState } from '@/core';
import type { Proposal, ProposalDetail } from '@/shared/api/logos';
import type { EconomyRow } from '@/shared/db/economies';
import { getSetting, setSetting } from '@/shared/db/settings';
import { hostOf, percent } from '@/shared/lib/format';

export type ProposalType = Parameters<typeof payloads.proposal>[0]['type'];

export type ParsedProposal = {
  id: string;
  type: ProposalType;
  proposer: string;
  expires: number;
  eldersVersion: string;
  amount?: string;
  recipient?: string;
  reason?: string;
  elder?: string;
  server?: string;
};

/**
 * Reads a proposal from its own signed payload and rebuilds it with the core's builder. The id a vote names is the one
 * this phone computed, so nobody can be shown one proposal and sign another.
 */
export function parseProposal(
  p: Pick<Proposal, 'id' | 'payload' | 'signature'>,
  economyId: string,
): ParsedProposal {
  const f = JSON.parse(p.payload) as Record<string, string>;
  const built = payloads.proposal(f as unknown as Parameters<typeof payloads.proposal>[0]);
  if (built.payload !== p.payload || built.id !== p.id || f.economy !== economyId)
    throw new Error("This proposal doesn't match its id");
  if (!verify(p.payload, p.signature, f.proposer))
    throw new Error("This proposal's signature doesn't verify");
  return {
    id: built.id,
    type: f.type as ProposalType,
    proposer: f.proposer,
    expires: Number(f.expires),
    eldersVersion: f.elders_version,
    amount: f.amount,
    recipient: f.recipient,
    reason: f.reason || undefined,
    elder: f.elder,
    server: f.server,
  };
}

export type Tally = { yes: string[]; no: string[]; required: number; elders: number };
/** Counts only votes whose signatures verify here. */
export function tally(p: ProposalDetail, economyId: string, state: EconomyState): Tally {
  const good = p.votes.filter((v) =>
    verify(
      payloads.vote({ economy: economyId, elder: v.elder, proposal: p.id, vote: v.vote }).payload,
      v.signature,
      v.elder,
    ),
  );
  const of = (x: 'yes' | 'no') => [...new Set(good.filter((v) => v.vote === x).map((v) => v.elder))];
  return { yes: of('yes'), no: of('no'), required: Number(p.required), elders: state.elders.size };
}

export const LABELS: Record<
  ProposalType,
  { label: string; icon: 'mint' | 'users' | 'server'; tone: 'accent' | 'info' | 'warn' }
> = {
  mint: { label: 'Mint', icon: 'mint', tone: 'accent' },
  'elder.add': { label: 'Add elder', icon: 'users', tone: 'info' },
  'elder.remove': { label: 'Remove elder', icon: 'users', tone: 'warn' },
  'server.migrate': { label: 'Move server', icon: 'server', tone: 'warn' },
};

export function titleOf(p: ParsedProposal, e: EconomyRow, name: (key: string) => string): string {
  switch (p.type) {
    case 'mint':
      return `Mint ${formatAmount(p.amount ?? '0', e.precision)} ${e.symbol} to ${name(p.recipient ?? '')}`;
    case 'elder.add':
      return `Add ${name(p.elder ?? '')} as an elder`;
    case 'elder.remove':
      return `Remove ${name(p.elder ?? '')} as an elder`;
    default:
      return `Move home to ${hostOf(p.server ?? '')}`;
  }
}

export function tallyWords(t: Tally, status: Proposal['status']): string {
  const votes = `${t.yes.length} yes · ${t.no.length} no`;
  if (status === 'executed') return `${votes} · executed`;
  if (status === 'rejected') return `${votes} · rejected`;
  if (status === 'invalid') return `${votes} · no longer valid`;
  const missing = t.required - t.yes.length;
  return missing === 1 && t.yes.length
    ? `${votes} · executes on the next yes`
    : `${votes} · ${t.required} of ${t.elders} needed`;
}

/** Reasons stay on the phone that wrote them. Only the hash is in the proposal. */
export const hashReason = (text: string) => (text.trim() ? sha256(text.trim()) : '');
export const keepReason = (text: string) =>
  text.trim() && setSetting(`reason:${hashReason(text)}`, text.trim());
export const reasonText = (hash: string | undefined) => (hash ? getSetting(`reason:${hash}`) : undefined);

export const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

export function supplyImpact(
  amount: string,
  state: EconomyState,
  holder: string | undefined,
  recipient: string | undefined,
) {
  const add = BigInt(amount);
  const after = state.supply + add;
  const mine = (holder && state.wallets.get(holder)?.balance) || 0n;
  const mineAfter = mine + (holder === recipient ? add : 0n);
  return {
    before: state.supply,
    after,
    raise: percent(add, state.supply),
    dilution: percent(add, after),
    share: percent(mine, state.supply, 3),
    shareAfter: percent(mineAfter, after, 3),
    holds: mine > 0n,
  };
}

import { z } from 'zod';
import { formats, type LedgerEntry, type Lock } from '@/core';
import { clientFor } from './client';
import { LogosError } from './errors';

/** Typed reads of every LOGOS endpoint (frontend.md 4.3). A response with the wrong shape is an error, never a guess. */
const text = z.string();
const count = z.string().regex(/^-?\d+$/);
const hash = z.string().regex(formats.hash);
const nullable = text.nullish().transform((v) => v ?? null);
const list = <T extends z.ZodType>(item: T) =>
  z.preprocess((v) => (v === undefined || v === null || v === '' ? [] : v), z.array(item));
const bool = z.preprocess(
  (v) => (v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : v),
  z.boolean(),
);

export const economySchema = z.object({
  id: hash,
  name: text,
  currency: text,
  symbol: text,
  precision: count,
  version: text,
  epoch: count,
  sequence: count,
  ledger_hash: hash,
  supply: count,
  elders_version: count,
  elders: count,
  wallets: count,
  compacted_to: count,
  genesis: text,
});
export const stateSchema = z.object({
  state_hash: hash,
  economy: hash,
  sequence: count,
  ledger_hash: hash,
  supply: count,
});
export const walletSchema = z.object({
  key: text,
  balance: count,
  nonce: count,
  elder: bool,
  reserved: z.preprocess((v) => v ?? '0', count),
});
export const entrySchema = z.object({
  sequence: count,
  previous: hash,
  operation: hash,
  type: text,
  algorithm: text.optional(),
  payload: text,
  signatures: text,
  hash,
});
export const lockSchema = z.object({
  id: hash,
  sender: text,
  recipient: text,
  amount: count,
  hashlock: hash,
  expires: count,
  counter_economy: hash,
  counter_server: text,
  counter_amount: count,
  status: z.enum(['locked', 'claimed', 'refunded']),
  secret: nullable,
});
export const statsSchema = z.object({
  supply: count,
  wallets: count,
  locks_outstanding: count,
  locked_amount: count,
  transfers_7d: count,
  transfers_30d: count,
  active_wallets_30d: count,
  claims_30d: count,
  refunds_30d: count,
});
export const elderSchema = z.object({ key: text, since: count });
export const proposalSchema = z.object({
  id: hash,
  type: text,
  payload: text,
  proposer: text,
  signature: text,
  elders_version: count,
  expires: count,
  status: z.enum(['pending', 'executed', 'rejected', 'invalid']),
  created: nullable,
});
export const voteSchema = z.object({ elder: text, vote: z.enum(['yes', 'no']), signature: text });
export const proposalDetailSchema = proposalSchema.extend({ votes: list(voteSchema), required: count });
export const checkpointSchema = z.object({
  id: hash,
  sequence: count,
  payload: text,
  previous: nullable,
  status: z.enum(['pending', 'ratified', 'superseded']),
  squash: nullable,
  created: nullable,
});
export const checkpointDetailSchema = checkpointSchema.extend({
  snapshot: text,
  signatures: list(z.object({ kind: text, elder: text, signature: text })),
  delegations: list(z.object({ kind: text, elder: text, delegate: text, nonce: count, signature: text })),
});
export const migrationSchema = z.object({
  sequence: count,
  epoch: count,
  server: text,
  status: z.enum(['departed', 'arrived']),
});
export const delegateSchema = z.object({ delegate: nullable, nonce: z.preprocess((v) => v ?? '0', count) });
export const watchSchema = z.object({ id: text, status: text, claim_lock: hash, claim_expires: count });
const writtenSchema = z.object({
  sequence: count,
  hash,
  operation: hash.optional(),
  lock: hash.optional(),
  key: text.optional(),
  status: text.optional(),
});

export type EconomyInfo = z.infer<typeof economySchema>;
export type WalletInfo = z.infer<typeof walletSchema>;
export type ServerLock = z.infer<typeof lockSchema>;
export type Stats = z.infer<typeof statsSchema>;
export type Elder = z.infer<typeof elderSchema>;
export type Proposal = z.infer<typeof proposalSchema>;
export type ProposalDetail = z.infer<typeof proposalDetailSchema>;
export type Checkpoint = z.infer<typeof checkpointSchema>;
export type CheckpointDetail = z.infer<typeof checkpointDetailSchema>;
export type Migration = z.infer<typeof migrationSchema>;
export type Delegation = z.infer<typeof delegateSchema>;
export type WatchInfo = z.infer<typeof watchSchema>;

export function check<T extends z.ZodType>(schema: T, data: unknown, what: string): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success)
    throw new LogosError(
      'response',
      `The server's answer for ${what} isn't one this app can read.`,
      z.prettifyError(r.error),
    );
  return r.data;
}

type Page = { offset?: number; limit?: number };

export const logos = {
  economy: async (s: string) => check(economySchema, await clientFor(s).get('economy'), 'the economy'),
  state: async (s: string) => check(stateSchema, await clientFor(s).get('state'), 'the state'),
  /** undefined when the key has no wallet here. */
  wallet: async (s: string, key: string): Promise<WalletInfo | undefined> => {
    try {
      return check(walletSchema, await clientFor(s).get('wallet', { key }), 'the wallet');
    } catch (e) {
      if (e instanceof LogosError && e.kind === 'not-found') return undefined;
      throw e;
    }
  },
  ledger: async (s: string, after: string, limit = 1000): Promise<LedgerEntry[]> =>
    check(list(entrySchema), await clientFor(s).list('ledger', { after, limit }), 'the ledger'),
  locks: async (s: string, q: { id?: string; hashlock?: string; wallet?: string; status?: string } & Page) =>
    check(list(lockSchema), await clientFor(s).list('locks', q), 'the locks'),
  stats: async (s: string) => check(statsSchema, await clientFor(s).get('stats'), 'the statistics'),
  elders: async (s: string) => check(list(elderSchema), await clientFor(s).list('elders'), 'the elders'),
  proposals: async (s: string, status?: string, page: Page = {}) =>
    check(list(proposalSchema), await clientFor(s).list('proposals', { status, ...page }), 'the proposals'),
  proposal: async (s: string, id: string) =>
    check(proposalDetailSchema, await clientFor(s).get('proposal', { id }), 'the proposal'),
  checkpoints: async (s: string, status?: string, page: Page = {}) =>
    check(
      list(checkpointSchema),
      await clientFor(s).list('checkpoints', { status, ...page }),
      'the checkpoints',
    ),
  checkpoint: async (s: string, id: string) =>
    check(checkpointDetailSchema, await clientFor(s).get('checkpoint', { id }), 'the checkpoint'),
  migrations: async (s: string) =>
    check(list(migrationSchema), await clientFor(s).list('migrations'), 'the migrations'),
  delegate: async (s: string, wallet: string): Promise<Delegation> =>
    check(delegateSchema, (await clientFor(s).get('delegate', { wallet })) ?? {}, 'the delegate'),
  archive: async (s: string, checkpoint: string) => clientFor(s).get('archive', { checkpoint }),
  registerWatch: async (
    s: string,
    w: { watch_server: string; watch_lock: string; claim_server: string; claim_lock: string },
  ) => check(watchSchema, await clientFor(s).post('watches', w), 'the claim relay'),
};

export const written = (data: unknown) => check(writtenSchema, data, 'the write');

/** The lock in the shape the core's checks use. */
export const coreLock = (l: ServerLock): Lock & { status: string } => ({
  id: l.id,
  sender: l.sender,
  recipient: l.recipient,
  amount: l.amount,
  hashlock: l.hashlock,
  expires: l.expires,
  counter_economy: l.counter_economy,
  counter_server: l.counter_server,
  counter_amount: l.counter_amount,
  status: l.status,
});

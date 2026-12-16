import type { payloads } from '@/core';
import { write } from '@/shared/api/client';
import { BlockedEconomyError, LogosError, NotHomeError, OfflineError } from '@/shared/api/errors';
import { written } from '@/shared/api/logos';
import { assertOnline } from '@/shared/api/online';
import {
  getEconomy,
  getEntryByOperation,
  listEntries,
  type EconomyRow,
  type EntryRow,
} from '@/shared/db/economies';
import { KeyUnavailableError, MAIN_KEY, signWith, SigningCancelledError, type KeyRef } from '@/shared/keys';
import { syncEconomy } from './engine';

type Built = ReturnType<typeof payloads.transfer>;

/** The server didn't answer, so nobody knows yet whether the write landed. */
export class UnknownOutcomeError extends Error {
  constructor(name: string) {
    super(
      `${name} didn't answer, so the app can't tell yet whether this went through. Check History before trying again.`,
    );
    this.name = 'UnknownOutcomeError';
  }
}

/**
 * True only when nothing can have reached the ledger: the server said no, or the app stopped before sending. Anything
 * else may have landed, so nobody may be told that nothing left, and no record of it may be dropped.
 */
export function certainlyNotSent(e: unknown): boolean {
  return (
    (e instanceof LogosError && e.refused) ||
    e instanceof OfflineError ||
    e instanceof NotHomeError ||
    e instanceof BlockedEconomyError ||
    e instanceof SigningCancelledError ||
    e instanceof KeyUnavailableError
  );
}

export type Submitted = { entry: EntryRow; economy: EconomyRow };

const without = (fields: Record<string, string>, ...names: string[]) =>
  Object.fromEntries(Object.entries(fields).filter(([k]) => !names.includes(k)));

/** Signs one payload the app built itself. The phone asks for Face ID or the passcode here. */
export async function signPayload(built: Built, prompt: string, key: KeyRef = MAIN_KEY) {
  assertOnline();
  return signWith(key, built, prompt);
}

/**
 * The one way an operation reaches a ledger: sign, post to the home, check the server accepted exactly what was signed,
 * then verify the new entry like any other (frontend.md 4.3). It never posts twice.
 */
export async function submit(
  economyId: string,
  path: 'wallets' | 'transfers' | 'locks',
  built: Built,
  prompt: string,
): Promise<Submitted> {
  const economy = required(economyId);
  const { signature } = await signPayload(built, prompt);
  return deliver(
    economy,
    path,
    { ...without(built.fields, 'type', 'economy'), signature },
    (e) => e.operation === built.id,
    (r) => (r.operation ?? r.lock ?? built.id) === built.id,
  );
}

/** Claims and refunds carry no signature and a time the server picks, so the entry is found by the lock it names. */
export async function settle(
  economyId: string,
  kind: 'claims' | 'refunds',
  lock: string,
  secret?: string,
): Promise<Submitted> {
  assertOnline();
  const type = kind === 'claims' ? 'exchange.claim' : 'exchange.refund';
  const match = (e: EntryRow) => e.type === type && (JSON.parse(e.payload) as { lock: string }).lock === lock;
  return deliver(
    required(economyId),
    kind,
    secret ? { lock, secret } : { lock },
    match,
    (r) => r.lock === undefined || r.lock === lock,
  );
}

function required(id: string): EconomyRow {
  const economy = getEconomy(id);
  if (!economy) throw new Error('That economy is not on this phone');
  return economy;
}

async function deliver(
  economy: EconomyRow,
  path: string,
  body: Record<string, string>,
  match: (e: EntryRow) => boolean,
  same: (r: ReturnType<typeof written>) => boolean,
): Promise<Submitted> {
  const find = () =>
    body.lock
      ? listEntries(economy.id, 'desc').find(match)
      : listEntries(economy.id, 'desc', 200).find(match);
  try {
    const reply = written(await write(economy, path, body));
    if (!same(reply)) throw new Error('The server answered about a different operation.');
  } catch (e) {
    if (certainlyNotSent(e)) {
      // A moved economy, a used nonce: catch up, so the next try starts from what is true now.
      if (e instanceof LogosError && e.kind === 'conflict')
        await syncEconomy(economy.id).catch(() => undefined);
      throw e;
    }
    // No clear answer is not a no. The ledger decides below.
  }
  await syncEconomy(economy.id).catch(() => undefined);
  const entry = find();
  if (!entry) throw new UnknownOutcomeError(economy.name);
  return { entry, economy: required(economy.id) };
}

export { getEntryByOperation };

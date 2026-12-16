import { payloads } from '@/core';
import { getPublicKey } from '@/shared/keys/public-key';
import { joinedEconomy } from '@/shared/lib/progress';
import { submit } from './submit';

export function buildRegister(economyId: string) {
  const key = getPublicKey();
  if (!key) throw new Error('This phone has no key yet');
  return payloads.walletCreate(economyId, key);
}

/** Puts this phone's key in an economy, so it can hold and send there. */
export async function registerWallet(economyId: string, name: string) {
  const done = await submit(economyId, 'wallets', buildRegister(economyId), `Register in ${name}`);
  return { ...done, xp: joinedEconomy(economyId) };
}

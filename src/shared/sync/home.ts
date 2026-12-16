import { canonical, isServerUrl, sha256 } from '@/core';
import type { Migration } from '@/shared/api/logos';

/** Parses a genesis payload and proves it belongs to the id the person was given. */
export function parseGenesis(payload: string, id: string): Record<string, string> {
  if (sha256(payload) !== id) throw new Error("This server's genesis doesn't hash to that economy id.");
  let fields: Record<string, string>;
  try {
    fields = JSON.parse(payload) as Record<string, string>;
    if (canonical(fields) !== payload || fields.type !== 'genesis' || fields.version !== '1')
      throw new Error();
  } catch {
    throw new Error("This server's genesis isn't one this app can read.");
  }
  if (!isServerUrl(fields.server ?? ''))
    throw new Error('This economy has no home server, so the app does not support it.');
  return fields;
}

/** The home a server claims: the latest migration's server, or the genesis server (frontend.md 7.2). */
export function homeFrom(
  genesis: Record<string, string>,
  migrations: Pick<Migration, 'sequence' | 'server'>[],
): string {
  const latest = [...migrations].sort((a, b) => Number(BigInt(b.sequence) - BigInt(a.sequence)))[0];
  const home = latest?.server ?? genesis.server;
  if (!isServerUrl(home)) throw new Error("This economy's home server has an address the app can't use.");
  return home;
}

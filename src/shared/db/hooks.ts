import { useQuery } from '@tanstack/react-query';
import { shortKey } from '@/shared/lib/format';
import { listArchives } from './archives';
import { listContacts } from './contacts';
import { getEntry, listEntries, listEconomies } from './economies';
import { listProgress } from './progress';
import { getTrade, listTrades } from './trades';
import { getPublicKey } from '@/shared/keys/public-key';
import { useEconomyStore } from '@/shared/stores/economy';

/** Live views of SQLite. Every write invalidates its ['db', table] prefix. */
const local = { staleTime: Infinity, retry: false } as const;

export const useContacts = () =>
  useQuery({ queryKey: ['db', 'contacts'], queryFn: listContacts, ...local }).data ?? [];
export const useTrades = () =>
  useQuery({ queryKey: ['db', 'trades'], queryFn: listTrades, ...local }).data ?? [];
export const useTrade = (hashlock: string) =>
  useQuery({ queryKey: ['db', 'trades', hashlock], queryFn: () => getTrade(hashlock) ?? null, ...local });
export const useProgressRows = () =>
  useQuery({ queryKey: ['db', 'progress'], queryFn: listProgress, ...local }).data ?? [];
export const useArchives = (economy: string) =>
  useQuery({ queryKey: ['db', 'archives', economy], queryFn: () => listArchives(economy), ...local }).data ??
  [];
export const useEconomies = () =>
  useQuery({ queryKey: ['db', 'economies'], queryFn: listEconomies, ...local });
export const useEntries = (economy: string | undefined) =>
  useQuery({
    queryKey: ['db', 'entries', economy],
    queryFn: () => listEntries(economy ?? ''),
    enabled: !!economy,
    ...local,
  });
export const useEntry = (economy: string | undefined, sequence: number) =>
  useQuery({
    queryKey: ['db', 'entries', economy, sequence],
    queryFn: () => getEntry(economy ?? '', sequence) ?? null,
    enabled: !!economy,
    ...local,
  });

/** The economy chosen in the switcher, or the first one. */
export function useCurrentEconomy() {
  const list = useEconomies().data ?? [];
  const selected = useEconomyStore((s) => s.selected);
  return list.find((e) => e.id === selected) ?? list[0];
}

/** Names for keys: "You", a contact's name, or the short key. */
export function useNames() {
  const contacts = useContacts();
  const me = getPublicKey();
  const map = new Map(contacts.map((c) => [c.key, c.name]));
  return {
    me,
    has: (key: string) => map.has(key),
    contact: (key: string) => map.get(key),
    of: (key: string) => (key === me ? 'You' : (map.get(key) ?? shortKey(key))),
  };
}

import { useQuery } from '@tanstack/react-query';
import { listEntries, type EconomyRow } from '@/shared/db/economies';
import { useEconomies } from '@/shared/db/hooks';
import { now } from '@/shared/lib/time';
import { summarise, type Book, type PairSummary } from './rates';

export const readBook = (economy: EconomyRow): Book => ({ economy, entries: listEntries(economy.id) });

/** Every pair of economies on this phone, from their verified ledgers. Recomputed only when a ledger head moves. */
export function usePairs(): { pairs: PairSummary[]; isLoading: boolean } {
  const economies = (useEconomies().data ?? []).filter((e) => e.status === 'ok');
  const q = useQuery({
    queryKey: ['pairs', ...economies.map((e) => e.head_hash)],
    enabled: economies.length > 0,
    staleTime: Infinity,
    queryFn: () => {
      const books = economies.map(readBook);
      const at = now();
      return books.flatMap((a, i) => books.slice(i + 1).map((b) => summarise(a, b, at)));
    },
  });
  return { pairs: q.data ?? [], isLoading: q.isLoading };
}

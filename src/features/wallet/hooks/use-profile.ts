import { useMemo } from 'react';
import { useEconomies, useProgressRows, useTrades } from '@/shared/db/hooks';
import { listEntries } from '@/shared/db/economies';
import { getPublicKey } from '@/shared/keys';
import { BADGES, levelOf, type BadgeId } from '@/shared/lib/progress';
import { streak } from '@/shared/lib/streak';

export type Profile = {
  xp: number;
  level: ReturnType<typeof levelOf>;
  trades: number;
  votes: number;
  streak: number;
  economies: number;
  badges: { id: BadgeId; name: string; icon: (typeof BADGES)[BadgeId]['icon']; earned: boolean }[];
};

/** Level, counts and badges, all read from this phone's own records (frontend.md 9.3). */
export function useProfile(): Profile {
  const rows = useProgressRows();
  const trades = useTrades();
  const economies = useEconomies().data;
  return useMemo(() => {
    const key = getPublicKey();
    const earned = new Set(rows.map((r) => r.badge));
    const xp = rows.reduce((n, r) => n + r.xp, 0);
    // Yes votes of executed proposals are in the ledger; the app's own record adds the ones still open or rejected.
    const voted = new Set(rows.filter((r) => r.badge.startsWith('vote:')).map((r) => r.badge.slice(5)));
    for (const e of economies ?? [])
      for (const x of listEntries(e.id))
        if (
          ['mint', 'elder.add', 'elder.remove', 'server.migrate'].includes(x.type) &&
          key &&
          x.signatures.includes(key)
        )
          voted.add(x.operation);
    return {
      xp,
      level: levelOf(xp),
      trades: trades.filter((t) => t.status === 'complete').length,
      votes: voted.size,
      streak: streak(rows),
      economies: economies?.length ?? 0,
      badges: (Object.keys(BADGES) as BadgeId[]).map((id) => ({
        id,
        name: BADGES[id].name,
        icon: BADGES[id].icon,
        earned: earned.has(id),
      })),
    };
  }, [rows, trades, economies]);
}

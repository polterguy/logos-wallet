import { queryClient } from '@/shared/api/query-client';
import { now } from '@/shared/lib/time';
import { database } from './database';

/** A badge, or an XP event such as `join:<economy>`. Each is earned once. */
export type ProgressRow = { badge: string; earned_at: number; xp: number };

export const listProgress = () =>
  database().getAllSync<ProgressRow>('select * from progress order by earned_at');

/** Returns the XP earned now: 0 when it was earned before. */
export function award(badge: string, xp: number): number {
  const r = database().runSync(
    'insert into progress (badge, earned_at, xp) values (?, ?, ?) on conflict do nothing',
    [badge, now(), xp],
  );
  if (!r.changes) return 0;
  void queryClient.invalidateQueries({ queryKey: ['db', 'progress'] });
  return xp;
}

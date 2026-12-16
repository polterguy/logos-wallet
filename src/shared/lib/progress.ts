import { award } from '@/shared/db/progress';

/** The badges of frontend.md 9.3. XP rewards taking part, never how much or how often someone trades. */
export const BADGES = {
  'backed-up': { name: 'Backed up', xp: 50, icon: 'shield' },
  'first-trade': { name: 'First trade', xp: 40, icon: 'swap' },
  voter: { name: 'Voter', xp: 30, icon: 'gov' },
  'verifier-7': { name: '7-day verifier', xp: 50, icon: 'book' },
  elder: { name: 'Elder', xp: 100, icon: 'users' },
  delegate: { name: 'Delegate', xp: 30, icon: 'key' },
  founder: { name: 'Founder', xp: 100, icon: 'mint' },
  'verifier-30': { name: '30-day verifier', xp: 100, icon: 'book' },
  'bridge-builder': { name: 'Bridge builder', xp: 60, icon: 'link' },
} as const;
export type BadgeId = keyof typeof BADGES;

export const earn = (badge: BadgeId) => award(badge, BADGES[badge].xp);
export const joinedEconomy = (id: string) => award(`join:${id}`, 20);
export const signedCheckpoint = (id: string) => award(`checkpoint:${id}`, 30);
/** Adds the XP to a toast only when some was really earned. */
export const withXp = (text: string, xp: number) => (xp ? `${text} · +${xp} XP` : text);

export const XP_PER_LEVEL = 150;
export const LEVELS = ['Newcomer', 'Member', 'Citizen', 'Steward', 'Guardian', 'Keeper'];
export function levelOf(xp: number) {
  const index = Math.min(LEVELS.length - 1, Math.floor(xp / XP_PER_LEVEL));
  const top = index === LEVELS.length - 1;
  return {
    level: index + 1,
    name: LEVELS[index],
    next: top ? undefined : LEVELS[index + 1],
    nextAt: top ? undefined : (index + 1) * XP_PER_LEVEL,
    progress: top ? 1 : (xp - index * XP_PER_LEVEL) / XP_PER_LEVEL,
  };
}

import { parseLink, SCHEME } from '@/shared/lib/links';

/** Turns a scanned or tapped logoswallet:// link into a screen. A damaged link opens the app normally. */
export function redirectSystemPath({ path }: { path: string }): string {
  if (!path.startsWith(SCHEME)) return path;
  const link = parseLink(path);
  switch (link?.kind) {
    case 'economy':
      return `/economies/add?id=${link.id}&server=${encodeURIComponent(link.server)}`;
    case 'pay':
      return `/wallet/review?key=${encodeURIComponent(link.key)}&economy=${link.economy}${link.amount ? `&amount=${link.amount}` : ''}`;
    case 'deal':
      return `/exchange/deal/${link.data}`;
    default:
      return '/';
  }
}

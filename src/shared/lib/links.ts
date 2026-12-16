import { formats, isAmount, isPublicKey, isServerUrl } from '@/core';
import { decodeDeal, type DealLink } from './deal';

export const SCHEME = 'logoswallet://';

export type ParsedLink =
  | { kind: 'economy'; id: string; server: string }
  | { kind: 'pay'; key: string; economy: string; amount?: string }
  | { kind: 'deal'; data: string; deal: DealLink }
  | { kind: 'key'; key: string };

const query = (p: Record<string, string | undefined>) =>
  Object.entries(p)
    .filter((e): e is [string, string] => !!e[1])
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');

export const economyLink = (id: string, server: string) => `${SCHEME}economy?${query({ id, server })}`;
export const payLink = (p: { key: string; economy: string; amount?: string }) => `${SCHEME}pay?${query(p)}`;

/** Everything in a link is untrusted: each field must match its protocol format, or the link is refused. */
export function parseLink(text: string): ParsedLink | undefined {
  const t = text.trim();
  if (isPublicKey(t)) return { kind: 'key', key: t };
  if (!t.startsWith(SCHEME)) return undefined;
  const rest = t.slice(SCHEME.length).replace(/^\//, '');
  if (rest.startsWith('deal/')) {
    const data = rest.slice(5);
    try {
      return { kind: 'deal', data, deal: decodeDeal(data) };
    } catch {
      return undefined;
    }
  }
  const [path, qs = ''] = rest.split('?');
  const q: Record<string, string> = {};
  try {
    for (const part of qs.split('&').filter(Boolean)) {
      const i = part.indexOf('=');
      if (i > 0) q[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1));
    }
  } catch {
    return undefined;
  }
  if (path === 'economy' && formats.hash.test(q.id ?? '') && isServerUrl(q.server ?? ''))
    return { kind: 'economy', id: q.id, server: q.server };
  if (path === 'pay' && isPublicKey(q.key ?? '') && formats.hash.test(q.economy ?? '')) {
    if (q.amount !== undefined && !isAmount(q.amount)) return undefined;
    return { kind: 'pay', key: q.key, economy: q.economy, amount: q.amount };
  }
  return undefined;
}
